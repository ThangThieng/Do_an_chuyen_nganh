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
