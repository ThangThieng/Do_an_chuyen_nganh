"""Hồ sơ tương tác môn: 6 chỉ số theo khoảng 7/14/30 ngày / từ đầu kỳ (bảng fact_course_engagement)."""
from __future__ import annotations

import pytest

from tests.backend.conftest import API

BASE = f"{API}/admin/engagement"
KEYS = {"reach", "days", "material", "coverage", "ontime", "skip"}


@pytest.mark.parametrize("window", [7, 14, 30, 0])
def test_courses_profile(client, admin_headers, courses, window):
    body = client.get(f"{BASE}/courses", params={"window": window}, headers=admin_headers).json()
    items = body["items"]
    assert {i["course_id"] for i in items} == {c["course_id"] for c in courses}
    assert set(body["medians"]) == KEYS
    for i in items:
        assert set(i["metrics"]) == KEYS
        assert i["small"] == (i["enrolled"] < 10)
        for key, m in i["metrics"].items():
            if m["value"] is not None and key != "days":
                assert 0 <= m["value"] <= 100
        # Ô của biểu đồ 4 ô chỉ có khi đủ cả độ phủ và nộp đúng hạn
        has_both = i["metrics"]["reach"]["value"] is not None and i["metrics"]["ontime"]["value"] is not None
        assert (i["quadrant"] is not None) == has_both
        assert "teacher" not in str(i.keys()).lower()        # không hiện tên giảng viên


def test_groups_sum_to_scope(client, admin_headers):
    body = client.get(f"{BASE}/groups", params={"window": 14, "group": "department"}, headers=admin_headers).json()
    scope = body["scope"]
    assert sum(i["enrolled"] for i in body["items"]) == scope["enrolled"]
    assert sum(i["course_count"] for i in body["items"]) == scope["course_count"]
    reach = scope["metrics"]["reach"]
    assert reach["den"] == scope["enrolled"]
    assert reach["value"] == pytest.approx(round(100 * reach["num"] / reach["den"], 1))


def test_course_detail_matches_list(client, admin_headers, courses):
    listed = {i["course_id"]: i for i in
              client.get(f"{BASE}/courses", params={"window": 14}, headers=admin_headers).json()["items"]}
    course_id = courses[0]["course_id"]
    body = client.get(f"{BASE}/courses/{course_id}", params={"window": 14}, headers=admin_headers).json()
    assert {k: m["value"] for k, m in body["course"]["metrics"].items()} == \
        {k: m["value"] for k, m in listed[course_id]["metrics"].items()}
    for a in body["funnel"]:
        assert a["ontime"] <= a["submitted"] <= a["assigned"]
    for w in body["weekly"]:
        assert 0 <= w["active"] <= w["enrolled"] and 1 <= w["days_in_week"] <= 7


def test_report_enrollment_has_engagement_columns(client, admin_headers, courses):
    body = client.get(f"{API}/admin/reports/preview", params={"report_type": "enrollment", "window": 30,
                                                              "page_size": 200}, headers=admin_headers).json()
    keys = {c["key"] for c in body["columns"]}
    assert {"eng_reach", "eng_days", "eng_material", "eng_coverage", "eng_ontime", "eng_skip"} <= keys
    assert body["filters"]["window"] == 30
    listed = {i["course_id"]: i for i in
              client.get(f"{BASE}/courses", params={"window": 30}, headers=admin_headers).json()["items"]}
    for row in body["items"]:
        want = listed[row["course_id"]]["metrics"]["reach"]["value"]
        if want is None:
            assert row["eng_reach"] is None
        else:   # SQL làm tròn nửa lên, Python làm tròn ngân hàng: lệch tối đa 0,1 ở chữ số cuối
            assert float(row["eng_reach"]) == pytest.approx(want, abs=0.1)


def test_validation_and_access(client, admin_headers, teacher_headers):
    assert client.get(f"{BASE}/courses", params={"window": 10}, headers=admin_headers).status_code == 422
    assert client.get(f"{API}/admin/reports/preview", params={"report_type": "enrollment", "window": 5},
                      headers=admin_headers).status_code == 422
    assert client.get(f"{BASE}/courses/999999", headers=admin_headers).status_code == 404
    assert client.get(f"{BASE}/courses", headers=teacher_headers).status_code == 403
