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
