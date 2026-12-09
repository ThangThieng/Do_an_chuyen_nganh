"""
Biến đổi cho job course_engagement (V019 – hồ sơ tương tác môn, phương án duyệt 09/12/2026).
Hàm thuần (không truy cập CSDL) để kiểm thử bằng dữ liệu nhỏ.

Khoảng thời gian (window_days):
  7 / 14 / 30  N ngày lịch gần nhất tính cả ngày của AS_OF; khoảng liền trước = N ngày ngay trước đó (cột *_prev)
  0            từ ngày bắt đầu môn tới AS_OF (không có khoảng liền trước)

Sáu chỉ số (lưu tử số / mẫu số, tỷ lệ tính ở API):
  A1 active_students     SV có >= 1 ngày hoạt động trong khoảng (nhật ký trong môn, bài nộp, lượt làm bài kiểm tra)
  A2 days_per_week       trung vị (trên MỌI SV ghi danh, kể cả 0 ngày) số ngày hoạt động / số tuần của khoảng; chỉ đếm
                         từ ngày đầu của nhật ký (bằng chứng bài nộp trước đó không làm phồng số ngày)
  B1 material_students   SV đã mở >= 1 tài liệu trong khoảng
  B2 content_covered     cộng dồn tới cuối khoảng: tài liệu đang hiện được >= 50% SV ghi danh mở / số tài liệu
  C1 ontime_pairs        cặp (SV, bài) có hạn hiệu lực trong khoảng: nộp trước hạn / tổng; late_pairs = nộp sau hạn
  C2 skipped_pairs       trong các cặp có hạn từ ngày đầu nhật ký: tới cuối khoảng SV chưa mở bài và chưa nộp
"""
from __future__ import annotations

import statistics
from datetime import date, datetime, timedelta

import pandas as pd

from common.settings import APP_TIMEZONE
from etl.config import TZ

WINDOWS = (7, 14, 30, 0)
COVERAGE_SHARE = 0.5           # tài liệu được coi là "được dùng" khi >= 50% lớp đã mở

ENGAGEMENT_COLUMNS = [
    "stat_date", "course_id", "window_days", "window_start", "enrolled",
    "active_students", "active_prev", "days_per_week", "days_per_week_prev",
    "material_students", "material_prev",
    "content_modules", "content_covered", "content_modules_prev", "content_covered_prev",
    "due_pairs", "ontime_pairs", "late_pairs", "due_pairs_prev", "ontime_pairs_prev",
    "view_pairs", "skipped_pairs", "view_pairs_prev", "skipped_pairs_prev", "etl_run_id",
]
ENGAGEMENT_KEYS = ["course_id", "stat_date", "window_days"]
FUNNEL_COLUMNS = ["stat_date", "course_id", "assign_id", "kind", "name", "duedate", "assigned", "opened", "submitted",
                  "ontime", "views_known", "etl_run_id"]
FUNNEL_KEYS = ["course_id", "stat_date", "assign_id"]
WEEKLY_COLUMNS = ["stat_date", "course_id", "week_start", "enrolled", "active", "days_in_week", "etl_run_id"]
WEEKLY_KEYS = ["course_id", "stat_date", "week_start"]


def local_day(ts: int) -> date:
    return pd.Timestamp(int(ts), unit="s", tz="UTC").tz_convert(APP_TIMEZONE).date()


def day_start_ts(day: date) -> int:
    return int(pd.Timestamp(day).tz_localize(APP_TIMEZONE).timestamp())


def _ts_or_none(value) -> datetime | None:
    if value is None or pd.isna(value) or int(value) <= 0:
        return None
    return pd.Timestamp(int(value), unit="s", tz="UTC").tz_convert(APP_TIMEZONE).to_pydatetime()


class _Course:
    """Dữ liệu đã gom của một môn để tính nhanh theo nhiều khoảng."""

    def __init__(self, course_id: int, startdate: int, users: list[int], activity: pd.DataFrame, modules: pd.DataFrame,
                 views: pd.DataFrame, pairs: pd.DataFrame):
        self.course_id = course_id
        self.startdate = int(startdate)
        self.users = users
        self.enrolled = len(users)
        self.activity = activity                     # user_id, day, has_log, has_material
        self.materials = modules[modules["is_material"]]
        cmid_of = {int(a): int(c) for a, c in zip(modules["assign_id"], modules["cmid"]) if pd.notna(a)}
        self.first_view = {(int(u), int(c)): int(t) for u, c, t in
                           zip(views["user_id"], views["cmid"], views["first_view_ts"])}
        pairs = pairs.copy()
        pairs["cmid"] = [cmid_of.get(int(a)) for a in pairs["assign_id"]]
        self.pairs = pairs                            # user_id, assign_id, duedate, submitted_ts, cmid, kind, assign_name

    # ---- A1, A2, B1
    def active(self, first: date, last: date) -> int:
        a = self.activity
        return int(a.loc[(a["day"] >= first) & (a["day"] <= last), "user_id"].nunique())

    def material(self, first: date, last: date) -> int:
        a = self.activity
        return int(a.loc[(a["day"] >= first) & (a["day"] <= last) & a["has_material"], "user_id"].nunique())

    def days_per_week(self, first: date, last: date, log_start: date) -> float:
        first = max(first, log_start)
        span = (last - first).days + 1
        if span <= 0 or not self.enrolled:
            return 0.0
        a = self.activity
        counts = a.loc[(a["day"] >= first) & (a["day"] <= last)].groupby("user_id")["day"].nunique()
        per_user = [int(counts.get(u, 0)) for u in self.users]
        return round(statistics.median(per_user) * 7 / span, 2)

    # ---- B2
    def coverage(self, end_ts: int) -> tuple[int, int]:
        mats = self.materials[self.materials["added_ts"] <= end_ts]
        covered = 0
        for cmid in mats["cmid"]:
            opened = sum(1 for u in self.users if self.first_view.get((u, int(cmid)), end_ts + 1) <= end_ts)
            covered += self.enrolled > 0 and opened >= COVERAGE_SHARE * self.enrolled
        return len(mats), int(covered)

    # ---- C1, C2
    def assignments(self, start_ts: int, end_ts: int, log_start_ts: int) -> dict:
        p = self.pairs
        due = p[(p["duedate"] > 0) & (p["duedate"] >= start_ts) & (p["duedate"] <= end_ts)]
        sub = due["submitted_ts"]
        submitted = sub.notna() & (sub <= end_ts)
        ontime = submitted & (sub <= due["duedate"])
        late = submitted & (sub > due["duedate"])
        known = due[(due["duedate"] >= log_start_ts) & due["cmid"].notna()]
        skipped = 0
        for r in known.itertuples(index=False):
            done = pd.notna(r.submitted_ts) and r.submitted_ts <= end_ts
            seen = self.first_view.get((int(r.user_id), int(r.cmid)), end_ts + 1) <= end_ts
            skipped += not done and not seen
        return {"due": len(due), "ontime": int(ontime.sum()), "late": int(late.sum()),
                "view": len(known), "skipped": int(skipped)}


def _split(frame: pd.DataFrame, course_id: int) -> pd.DataFrame:
    return frame[frame["course_id"] == course_id]


def build_courses(courses: pd.DataFrame, enrolments: pd.DataFrame, activity: pd.DataFrame, modules: pd.DataFrame,
                  views: pd.DataFrame, assignments: pd.DataFrame) -> list[_Course]:
    activity = activity.copy()
    activity["day"] = pd.to_datetime(activity["day"]).dt.date
    activity["has_material"] = activity["has_material"].astype(bool)
    modules = modules.copy()
    modules["is_material"] = modules["is_material"].astype(bool)
    assignments = assignments.copy()
    assignments["duedate"] = assignments["duedate"].fillna(0).astype("int64")
    result = []
    for c in courses.itertuples(index=False):
        cid = int(c.course_id)
        users = sorted(int(u) for u in _split(enrolments, cid)["user_id"])
        result.append(_Course(cid, c.startdate, users, _split(activity, cid), _split(modules, cid), _split(views, cid),
                              _split(assignments, cid)))
    return result


def engagement_rows(courses: list[_Course], as_of: datetime, log_start: datetime, run_id: int) -> list[dict]:
    as_of_ts = int(as_of.timestamp())
    end_day = as_of.astimezone(TZ).date()
    log_day = log_start.astimezone(TZ).date()
    log_ts = int(log_start.timestamp())
    rows = []
    for c in courses:
        for w in WINDOWS:
            if w:
                first = end_day - timedelta(days=w - 1)
                start_ts = day_start_ts(first)
            else:
                first, start_ts = local_day(c.startdate), c.startdate
            cov = c.coverage(as_of_ts)
            asg = c.assignments(start_ts, as_of_ts, log_ts)
            row = {
                "stat_date": end_day, "course_id": c.course_id, "window_days": w, "window_start": first,
                "enrolled": c.enrolled,
                "active_students": c.active(first, end_day),
                "days_per_week": c.days_per_week(first, end_day, log_day),
                "material_students": c.material(first, end_day),
                "content_modules": cov[0], "content_covered": cov[1],
                "due_pairs": asg["due"], "ontime_pairs": asg["ontime"], "late_pairs": asg["late"],
                "view_pairs": asg["view"], "skipped_pairs": asg["skipped"],
                "active_prev": None, "days_per_week_prev": None, "material_prev": None,
                "content_modules_prev": None, "content_covered_prev": None, "due_pairs_prev": None,
                "ontime_pairs_prev": None, "view_pairs_prev": None, "skipped_pairs_prev": None,
                "etl_run_id": run_id,
            }
            if w:
                p_first, p_last = first - timedelta(days=w), first - timedelta(days=1)
                p_end_ts = start_ts - 1
                p_cov = c.coverage(p_end_ts)
                p_asg = c.assignments(day_start_ts(p_first), p_end_ts, log_ts)
                row.update({
                    "active_prev": c.active(p_first, p_last),
                    "days_per_week_prev": c.days_per_week(p_first, p_last, log_day) if p_last >= log_day else None,
                    "material_prev": c.material(p_first, p_last),
                    "content_modules_prev": p_cov[0], "content_covered_prev": p_cov[1],
                    "due_pairs_prev": p_asg["due"], "ontime_pairs_prev": p_asg["ontime"],
                    "view_pairs_prev": p_asg["view"], "skipped_pairs_prev": p_asg["skipped"],
                })
                if p_first < log_day:           # khoảng trước có phần không có nhật ký -> không so sánh hoạt động
                    row.update(active_prev=None, material_prev=None, days_per_week_prev=None)
            rows.append(row)
    return rows


def funnel_rows(courses: list[_Course], as_of: datetime, log_start: datetime, run_id: int) -> list[dict]:
    as_of_ts = int(as_of.timestamp())
    log_ts = int(log_start.timestamp())
    stat_date = as_of.astimezone(TZ).date()
    rows = []
    for c in courses:
        for assign_id, g in c.pairs.groupby("assign_id"):
            dues = g.loc[g["duedate"] > 0, "duedate"]
            general = int(dues.mode().min()) if len(dues) else None
            cmid = g["cmid"].iloc[0]
            opened = 0 if pd.isna(cmid) else sum(
                1 for u in g["user_id"] if c.first_view.get((int(u), int(cmid)), as_of_ts + 1) <= as_of_ts)
            sub = g["submitted_ts"]
            submitted = sub.notna() & (sub <= as_of_ts)
            ontime = submitted & ((g["duedate"] <= 0) | (sub <= g["duedate"]))
            rows.append({
                "stat_date": stat_date, "course_id": c.course_id, "assign_id": int(assign_id),
                "kind": str(g["kind"].iloc[0]), "name": str(g["assign_name"].iloc[0]),
                "duedate": _ts_or_none(general), "assigned": int(g["user_id"].nunique()), "opened": int(opened),
                "submitted": int(submitted.sum()), "ontime": int(ontime.sum()),
                "views_known": bool(general is not None and general >= log_ts and pd.notna(cmid)),
                "etl_run_id": run_id,
            })
    return rows


def weekly_rows(courses: list[_Course], as_of: datetime, log_start: datetime, run_id: int) -> list[dict]:
    end_day = as_of.astimezone(TZ).date()
    log_day = log_start.astimezone(TZ).date()
    rows = []
    for c in courses:
        first = max(local_day(c.startdate), log_day)
        week = first - timedelta(days=first.weekday())
        while week <= end_day:
            lo, hi = max(week, first), min(week + timedelta(days=6), end_day)
            rows.append({"stat_date": end_day, "course_id": c.course_id, "week_start": week, "enrolled": c.enrolled,
                         "active": c.active(lo, hi), "days_in_week": (hi - lo).days + 1, "etl_run_id": run_id})
            week += timedelta(days=7)
    return rows
