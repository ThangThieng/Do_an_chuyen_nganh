/**
 * Lưu lượng (đề xuất mục 3.4): câu hỏi chính "Hệ thống đông vào lúc nào, nên bảo trì lúc nào?".
 * R8 (kế hoạch E3.14): lưu lượng là dữ liệu yếu (ước tính từ nhật ký trong môn) nên khối 1 chỉ dùng số SO SÁNH –
 * giờ đông nhất gấp mấy lần trung bình, khung vắng nhất, so với khoảng trước; bỏ thẻ "Online hiện tại" và số tuyệt đối.
 */
import { Col, DatePicker, Row, Select, Table } from "antd";
import dayjs from "dayjs";
import { useEffect, useMemo, useState } from "react";
import { useFilters, useTrafficHeatmap, useTrafficHourly } from "../../api/hooks.js";
import { PeakLegend, trafficColumnsFor } from "../../charts/TrafficDualAxisChart.jsx";
import TrafficSmallMultiples from "../../charts/TrafficSmallMultiples.jsx";
import TrafficHeatmap, {
  HEATMAP_SCOPE_NOTE, OperationHints, heatmapRange, heatmapTableColumns, operationHints,
} from "../../charts/TrafficHeatmap.jsx";
import { compareTotals, hourAverages, peakOfHours } from "../../charts/trafficStats.js";
import { KpiCard, PageQuestion, QuestionBlock } from "../../components/common.jsx";
import DataScopeLine, { useDataScope } from "../../components/DataScopeLine.jsx";
import { peakHour } from "../../utils/conclusions.js";
import { fmtDateTime, fmtDecimal, fmtInt } from "../../utils/format.js";

const MAX_DAYS = 92;

export default function AdminTraffic() {
  const { data: filters } = useFilters();
  const asOf = filters ? dayjs(filters.as_of) : null;
  const [range, setRange] = useState(null);
  const [weeks, setWeeks] = useState(4);

  useEffect(() => {
    if (asOf && !range) setRange([asOf.subtract(6, "day").startOf("day"), asOf.startOf("day")]);
  }, [asOf, range]);

  const from = range?.[0]?.format("YYYY-MM-DD");
  const to = range?.[1]?.format("YYYY-MM-DD");
  const hourly = useTrafficHourly(from, to);
  const heatmap = useTrafficHeatmap(weeks);
  const scope = useDataScope();
  const items = hourly.data?.items;
  // Khoảng liền trước cùng độ dài (thẻ "So với khoảng trước"); bỏ so sánh nếu rơi vào thời gian chưa có nhật ký
  const length = range ? range[1].diff(range[0], "day") + 1 : 0;
  const prevFrom = range ? range[0].subtract(length, "day") : null;
  const prevUsable = !!prevFrom && !!scope?.dataFrom && !prevFrom.isBefore(dayjs(scope.dataFrom), "day");
  const prev = useTrafficHourly(prevUsable ? prevFrom.format("YYYY-MM-DD") : undefined,
    prevUsable ? range[0].subtract(1, "day").format("YYYY-MM-DD") : undefined);

  const stats = useMemo(() => {
    if (!items?.length) return null;
    // "Đông nhất" theo số người online cùng lúc (tải thực tế lên hệ thống), cùng số thì xét lượt hoạt động
    const busier = (a, b) => b.peak_online_users - a.peak_online_users || b.total_requests - a.total_requests;
    const total = items.reduce((s, i) => s + i.total_requests, 0);
    const top = [...items].sort(busier).slice(0, 10);
    const byHour = hourAverages(items, asOf?.format("YYYY-MM-DD"));
    return { peak: top[0], total, top, byHour, peakHour: peakOfHours(byHour) };
  }, [items, asOf]);
  const quiet = useMemo(() => operationHints(heatmap.data?.matrix, { top: 1 }).quiet[0], [heatmap.data]);
  const cmp = useMemo(() => compareTotals(items, prevUsable ? prev.data?.items : null), [items, prev.data, prevUsable]);

  const presets = asOf ? [
    { label: scope?.frozen ? `Ngày ${asOf.format("DD/MM")} (đến ${asOf.format("HH:mm")})` : "Hôm nay", value: [asOf.startOf("day"), asOf.startOf("day")] },
    { label: "7 ngày gần nhất", value: [asOf.subtract(6, "day").startOf("day"), asOf.startOf("day")] },
    { label: "30 ngày gần nhất", value: [asOf.subtract(29, "day").startOf("day"), asOf.startOf("day")] },
    // H3 (kế hoạch E4.03): dữ liệu chỉ có 61 ngày – thay mốc "90 ngày" bằng "Cả giai đoạn" (từ ngày đầu của dữ liệu)
    ...(scope?.dataFrom ? [{ label: "Cả giai đoạn", value: [dayjs(scope.dataFrom).startOf("day"), asOf.startOf("day")] }] : []),
  ] : [];
  const days = range ? range[1].diff(range[0], "day") + 1 : 0;

  return (
    <>
      <div className="filter-bar">
        <b>Khoảng thời gian:</b>
        <DatePicker.RangePicker
          aria-label="Khoảng thời gian" value={range} format="DD/MM/YYYY" presets={presets} allowClear={false}
          onChange={(value) => value && setRange(value)}
          disabledDate={(d) => (!!asOf && d.isAfter(asOf, "day")) || (!!scope?.dataFrom && d.isBefore(dayjs(scope.dataFrom), "day"))}
        />
        <span className="muted">{days > MAX_DAYS ? `Tối đa ${MAX_DAYS} ngày` : `${days} ngày · ${items ? fmtInt(items.length) : "–"} giờ`}</span>
      </div>

      <PageQuestion scope={<DataScopeLine />}>Hệ thống đông vào lúc nào, nên bảo trì lúc nào?</PageQuestion>

      <Row gutter={[16, 16]}>
        <Col span={24}>
          <QuestionBlock bare question="Đông nhất và vắng nhất vào lúc nào?" loading={!stats && hourly.isLoading}
            conclusion={stats ? peakHour(stats.byHour) : null}
            note="Lưu lượng ước tính từ nhật ký hoạt động trong các môn học (không có đăng nhập, trang chủ, ứng dụng) – chỉ dùng để so sánh giờ đông / vắng.">
            <Row gutter={[16, 16]}>
              <Col xs={24} md={8}>
                <KpiCard label="Giờ đông nhất trong ngày"
                  value={stats?.peakHour ? `${stats.peakHour.hour}h–${stats.peakHour.hour + 1}h` : "–"}
                  hint={stats?.peakHour ? `gấp ${fmtDecimal(stats.peakHour.factor, 1)} lần trung bình mỗi giờ` : undefined}
                  detail="Lượt hoạt động trung bình theo giờ trong ngày, trên các ngày trọn của khoảng đang chọn" />
              </Col>
              <Col xs={24} md={8}>
                <KpiCard label="Khung vắng nhất trong tuần" value={quiet ? quiet.label : "–"}
                  hint={quiet ? `trung bình ${fmtDecimal(quiet.avg, 1)} người online` : undefined}
                  detail={heatmap.data ? heatmapRange(heatmap.data, dayjs) : undefined} />
              </Col>
              <Col xs={24} md={8}>
                <KpiCard label="So với khoảng trước"
                  value={cmp.word ? `${cmp.word === "gần như không đổi" ? "Gần như không đổi" : `${cmp.word === "tăng" ? "Tăng" : "Giảm"} ${fmtDecimal(Math.abs(cmp.changePct), 1)}%`}` : "–"}
                  hint={cmp.prevTotal != null ? `${fmtInt(cmp.total)} lượt so với ${fmtInt(cmp.prevTotal)} lượt ở ${length} ngày liền trước`
                    : "Chưa đủ dữ liệu cho khoảng liền trước (nhật ký bắt đầu từ ngày đầu của dữ liệu)"} />
              </Col>
            </Row>
          </QuestionBlock>
        </Col>

        <Col span={24}>
          <QuestionBlock
            question="Hệ thống bận theo giờ ra sao?"
            subtitle={<>Lượt hoạt động = số sự kiện trong nhật ký Moodle (các môn học), không phải số lượt tải trang <PeakLegend inline /></>}
            loading={hourly.isLoading} error={hourly.error} fetching={hourly.isFetching} bare
            table={{ rowKey: "stat_hour", dataSource: items ?? [], columns: trafficColumnsFor(items) }}
          >
            {items && <TrafficSmallMultiples items={items} labelFormat={days <= 1 ? "HH:mm" : "DD/MM HH:mm"} />}
          </QuestionBlock>
        </Col>

        <Col xs={24} xl={15}>
          <QuestionBlock
            question="Nên bảo trì vào giờ nào?"
            subtitle={heatmapRange(heatmap.data, dayjs)}
            extra={(
              <Select size="small" value={weeks} onChange={setWeeks} aria-label="Số tuần" style={{ width: 110 }}
                options={[1, 2, 4, 8, 12].map((w) => ({ value: w, label: `${w} tuần` }))} />
            )}
            loading={heatmap.isLoading} error={heatmap.error} fetching={heatmap.isFetching} bare
            table={{ rowKey: (r) => `${r.day_of_week}-${r.hour_of_day}`, dataSource: heatmap.data?.matrix ?? [], columns: heatmapTableColumns }}
          >
            {heatmap.data && (
              <>
                <TrafficHeatmap matrix={heatmap.data.matrix} metric="online" />
                <OperationHints matrix={heatmap.data.matrix} />
                {/* H10 (kế hoạch E4.10): giới hạn của kết luận khung bảo trì, ngay dưới dòng kết luận */}
                <div className="block-note" data-role="maintenance-note">
                  Tính từ hoạt động trong các môn học; hoạt động ngoài môn (đăng nhập, trang chủ, ứng dụng điện thoại) không có
                  trong dữ liệu, nên khung "vắng nhất" chỉ là gợi ý. {HEATMAP_SCOPE_NOTE}
                </div>
              </>
            )}
          </QuestionBlock>
        </Col>
        <Col xs={24} xl={9}>
          <QuestionBlock question="10 giờ đông người nhất là khi nào?" bare loading={hourly.isLoading}>
            <Table
              size="small" rowKey="stat_hour" pagination={false} dataSource={stats?.top ?? []}
              columns={[
                { title: "#", render: (_, __, i) => i + 1, width: 40 },
                { title: "Giờ", dataIndex: "stat_hour", render: fmtDateTime },
                { title: "Online cao nhất", dataIndex: "peak_online_users", align: "right", render: fmtInt },
                { title: "Lượt hoạt động", dataIndex: "total_requests", align: "right", render: fmtInt },
              ]}
            />
          </QuestionBlock>
        </Col>
      </Row>
    </>
  );
}
