"""
API mới / đổi theo kế hoạch thực hiện đề xuất (docs/KE_HOACH_THUC_HIEN_DE_XUAT.md). Chạy trên bản sao *_test.
"""
from __future__ import annotations

from datetime import date

from tests.backend.conftest import API


def test_meta_freshness_has_data_from(client, admin_headers, db):
    """E3.03: ngày đầu của dữ liệu = ngày giờ đầu tiên có lượt hoạt động."""
    body = client.get(f"{API}/meta/freshness", headers=admin_headers).json()
    expected = db.execute("""SELECT MIN(stat_hour)::date FROM analytics.fact_server_traffic_hourly
                             WHERE total_requests > 0""").fetchone()[0]
    assert date.fromisoformat(str(body["data_from"])) == expected
    assert body["data_to"] == body["as_of"]


def test_risk_summary_criteria_counts(client, admin_headers, courses):
    """E3.04: số tiêu chí áp dụng được của từng môn; ngày 12/11: 8 môn 3/3, 27 môn 2/3, 3 môn 1/3."""
    counts: dict[int, int] = {}
    for c in courses:
        body = client.get(f"{API}/admin/courses/{c['course_id']}/risk-summary", headers=admin_headers).json()
        crit = body["criteria"]
        assert crit["applicable"] == 1 + crit["attendance"]["applicable"] + crit["assignment"]["applicable"]
        if not crit["attendance"]["applicable"]:
            assert crit["attendance"]["reason"] in ("few_days", "none")
        counts[crit["applicable"]] = counts.get(crit["applicable"], 0) + 1
    if len(courses) == 38:
        assert counts == {3: 8, 2: 27, 1: 3}


def test_students_sort_visible(client, admin_headers, courses):
    """E3.05: sort=visible xếp theo mức -> số lý do (nhiều trước) -> số ngày chưa vào môn (lâu trước, chưa có = lâu nhất)."""
    rank = {"RED": 0, "YELLOW": 1, "GREEN": 2}
    big = max(courses, key=lambda c: c["enrolled"])
    items = client.get(f"{API}/admin/courses/{big['course_id']}/risk-students",
                       params={"sort": "visible", "page_size": 200}, headers=admin_headers).json()["items"]
    keys = [(rank[i["risk_level"]], -len(i["risk_reasons"]),
             -(i["days_since_last_access"] if i["days_since_last_access"] is not None else 10**9)) for i in items]
    assert keys == sorted(keys)


def test_risk_trend_hidden_before_14d(client, admin_headers, db):
    """E4.04 / H4: đồ thị xu hướng bắt đầu khi đủ 14 ngày nhật ký (ngày đầu của nhật ký + 14)."""
    from datetime import timedelta
    first = db.execute("""SELECT MIN(stat_hour)::date FROM analytics.fact_server_traffic_hourly
                          WHERE total_requests > 0""").fetchone()[0]
    body = client.get(f"{API}/admin/risk-trend", headers=admin_headers).json()
    assert date.fromisoformat(str(body["hidden_before"])) == first + timedelta(days=14)
    assert all(date.fromisoformat(str(p["period_end"])) >= first + timedelta(days=14) for p in body["series"])


def test_report_and_course_list_have_criteria(client, admin_headers, courses):
    """E4.09 / H9: báo cáo cảnh báo có cột Tiêu chí đánh giá; danh sách môn có criteria khớp risk-summary."""
    body = client.get(f"{API}/admin/reports/preview", params={"report_type": "risk", "page_size": 200},
                      headers=admin_headers).json()
    keys = [c["key"] for c in body["columns"]]
    assert "criteria_text" in keys
    assert all(r["criteria_text"][:3] in ("1/3", "2/3", "3/3") for r in body["items"])
    fac = courses[0]["faculty_id"]
    items = client.get(f"{API}/admin/enrollment/faculties/{fac}/courses", headers=admin_headers).json()["items"]
    c = items[0]
    summ = client.get(f"{API}/admin/courses/{c['course_id']}/risk-summary", headers=admin_headers).json()
    assert c["criteria"]["applicable"] == summ["criteria"]["applicable"]


def test_reason_combos_sum_and_filter(client, admin_headers, courses):
    """E5.05 / B5: tổng các tổ hợp = số em Đỏ + Vàng; lọc theo tổ hợp trả đúng số em."""
    big = max(courses, key=lambda c: c["red_count"])
    cid = big["course_id"]
    summ = client.get(f"{API}/admin/courses/{cid}/risk-summary", headers=admin_headers).json()
    combos = summ["reason_combos"]
    assert sum(c["n"] for c in combos) == summ["red"] + summ["yellow"]
    top = combos[0]
    key = f"{top['a']}-{top['i']}-{top['s']}"
    rows = client.get(f"{API}/admin/courses/{cid}/risk-students",
                      params={"combo": key, "risk_level": top["level"], "page_size": 200}, headers=admin_headers).json()
    assert rows["total"] == top["n"]


def test_activity_group_and_class_weekly(client, admin_headers, db):
    """E5.06 / B6, E5.08 / B8: nhóm hoạt động 14 ngày của một em; đường trung bình lớp theo tuần."""
    row = db.execute("""SELECT course_id, user_id FROM analytics.fact_student_risk_summary
                        WHERE snapshot_date = (SELECT MAX(snapshot_date) FROM analytics.fact_student_risk_summary)
                          AND access_count_14d = 0 LIMIT 1""").fetchone()
    cid, uid = row
    cmp = client.get(f"{API}/admin/courses/{cid}/students/{uid}/compare", headers=admin_headers).json()
    g = cmp["activity_group"]
    assert g["group"] == "zero" and g["value"] == 0 and 1 <= g["zero_count"] <= g["n"]
    det = client.get(f"{API}/admin/courses/{cid}/students/{uid}", headers=admin_headers).json()
    weeks = det["class_weekly"]
    assert weeks and all(w["avg_total"] >= 0 for w in weeks)
    assert [w["week"] for w in weeks] == sorted(w["week"] for w in weeks)


def test_active_14d_rate(client, admin_headers, db, courses):
    """E5.09 / B9: % SV hoạt động 14 ngày khớp bảng fact (access_count_14d > 0 ở snapshot mới nhất)."""
    fac = courses[0]["faculty_id"]
    items = client.get(f"{API}/admin/enrollment/faculties/{fac}/courses", headers=admin_headers).json()["items"]
    c = items[0]
    expected = db.execute("""
        SELECT ROUND(100.0 * COUNT(*) FILTER (WHERE access_count_14d > 0) / COUNT(*), 2)
        FROM analytics.fact_student_risk_summary
        WHERE course_id = %s AND snapshot_date = (SELECT MAX(snapshot_date) FROM analytics.fact_student_risk_summary
                                                 WHERE course_id = %s)""", (c["course_id"], c["course_id"])).fetchone()[0]
    assert float(c["active_14d_rate"]) == float(expected)
    k = client.get(f"{API}/admin/overview/kpis", headers=admin_headers).json()
    assert 0 < k["active_14d_rate"] <= 100 and k["total_active_14d"] <= k["total_enrolled"]
    rates = sorted(float(i["active_14d_rate"]) for i in items if i["active_14d_rate"] is not None)
    if len(rates) == 38:      # dữ liệu thật 12/11: trung vị theo môn 81,2%
        assert round((rates[18] + rates[19]) / 2, 1) == 81.2


def test_class_views_m1_m2_m3(client, admin_headers, db, courses):
    """E6.02 / M2, E6.03 / M1, E6.04 / M3 – số liệu khớp bảng fact."""
    big = max(courses, key=lambda c: c["enrolled"])
    cid = big["course_id"]
    snap = db.execute("SELECT MAX(snapshot_date) FROM analytics.fact_student_risk_summary WHERE course_id = %s",
                      (cid,)).fetchone()[0]
    missing_total, n_students = db.execute("""SELECT COALESCE(SUM(missing_assignments_count), 0), COUNT(*)
        FROM analytics.fact_student_risk_summary WHERE course_id = %s AND snapshot_date = %s""", (cid, snap)).fetchone()
    m2 = client.get(f"{API}/admin/courses/{cid}/assignment-matrix", headers=admin_headers).json()
    assert sum(c["missing"] for c in m2["columns"]) == missing_total          # tổng ô thiếu = tổng bài thiếu của môn
    assert len(m2["rows"]) == n_students
    assert all(len(r["cells"]) == len(m2["columns"]) for r in m2["rows"])
    m1 = client.get(f"{API}/admin/courses/{cid}/activity-matrix", headers=admin_headers).json()
    assert len(m1["rows"]) == n_students
    for w in m1["weeks"]:
        if w["no_log"]:
            assert all(r["cells"][w["week"] - 1] is None for r in m1["rows"])
    m3 = client.get(f"{API}/admin/courses/{cid}/quadrant", headers=admin_headers).json()
    no_due = db.execute("""SELECT COUNT(*) FROM analytics.fact_student_risk_summary
        WHERE course_id = %s AND snapshot_date = %s AND total_assignments = 0""", (cid, snap)).fetchone()[0]
    assert m3["excluded"] == no_due and len(m3["points"]) + no_due == n_students
    assert m3["x_split"] >= 1 and m3["y_split"] == 80.0


def test_activity_matrix_bins(client, admin_headers, courses):
    """E6.03 / M1 – phân bố ô theo mức màu của cả 38 môn khớp Phụ lục 1 kế hoạch (19.852 ô; 45,4% bằng 0)."""
    bins = [0, 0, 0, 0, 0]
    for c in courses:
        m = client.get(f"{API}/admin/courses/{c['course_id']}/activity-matrix", headers=admin_headers).json()
        for r in m["rows"]:
            for v in r["cells"]:
                if v is not None:
                    bins[0 if v == 0 else 1 if v <= 5 else 2 if v <= 20 else 3 if v <= 50 else 4] += 1
    assert bins == [9007, 2254, 2967, 3751, 1873]


def test_quadrant_threshold_min_1(client, admin_headers, courses):
    """E6.04 / M3 – môn có trung vị 14 ngày bằng 0 vẫn có đường chia tại 1 lượt (9/38 môn)."""
    zero = 0
    for c in courses:
        q = client.get(f"{API}/admin/courses/{c['course_id']}/quadrant", headers=admin_headers).json()
        assert q["x_split"] == max(0.5 * q["class_median_14d"], 1.0)
        if q["class_median_14d"] == 0:
            zero += 1
    assert zero == 9
