/**
 * M3 – Biểu đồ 4 ô (đề xuất 4.3 M3; kế hoạch E6.04): ngang = lượt truy cập 14 ngày (thang căn bậc hai, ghi trên trục),
 * dọc = % bài đã nộp trên bài đã tới hạn. Đường chia theo đúng ngưỡng của luật đang áp dụng (API trả x_split, y_split).
 * Chấm: màu theo mức + hình khác nhau (tam giác / vuông / tròn) để không chỉ dựa vào màu. Nhấn chấm -> cửa sổ chi tiết.
 * Dưới 768 px: bảng 4 dòng (tên ô, số em, danh sách em).
 */
import { Grid } from "antd";
import { Scatter } from "react-chartjs-2";
import { useClassView } from "../api/hooks.js";
import { RISK, RISK_LEVELS } from "../theme/tokens.js";
import { quadrantSummary } from "../utils/conclusions.js";
import { fmtInt } from "../utils/format.js";
import { useSelectedStudent } from "../utils/selectedStudent.jsx";
import { QUADRANTS, QUADRANT_ORDER, quadrantGroups, sqrtScale, stackPoints } from "./classViews.js";
import { axis } from "./setup.js";

const SHAPE = { RED: "triangle", YELLOW: "rect", GREEN: "circle" };
const SHAPE_TEXT = { RED: "▲", YELLOW: "■", GREEN: "●" };
const X_TICKS = [0, 1, 5, 10, 20, 50, 100, 200, 500, 1000];

/** Vẽ hai đường chia và tên 4 ô ở góc. */
const splitLines = {
  id: "quadrantSplit",
  afterDatasetsDraw(chart, _args, opts) {
    const { ctx, chartArea: a, scales: { x, y } } = chart;
    const px = x.getPixelForValue(sqrtScale.to(opts.xSplit));
    const py = y.getPixelForValue(opts.ySplit);
    ctx.save();
    ctx.strokeStyle = "#52514e";
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom);
    ctx.moveTo(a.left, py); ctx.lineTo(a.right, py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#3d3c39";
    ctx.font = "600 12px system-ui, sans-serif";
    const pad = 6;
    const label = (key, ax, ay, align, base) => {
      ctx.textAlign = align; ctx.textBaseline = base;
      ctx.fillText(QUADRANTS[key].label, ax, ay);
    };
    label("low_access", a.left + pad, a.top + 2, "left", "top");
    label("ok", a.right - pad, a.top + 2, "right", "top");
    label("neither", a.left + pad + 14, a.bottom - 2, "left", "bottom");
    label("no_submit", a.right - pad, a.bottom - 2, "right", "bottom");
    // "×n" cạnh chấm gom nhiều em
    ctx.font = "600 11px system-ui, sans-serif";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    chart.data.datasets.forEach((ds, di) => {
      chart.getDatasetMeta(di).data.forEach((el, i) => {
        const n = ds.data[i].g.members.length;
        if (n > 1) ctx.fillText(`×${n}`, el.x + 10, el.y - 8);
      });
    });
    ctx.restore();
  },
};

function QuadrantTable({ groups, onPick }) {
  return (
    <table className="quadrant-table">
      <thead><tr><th scope="col">Ô</th><th scope="col">Số em</th><th scope="col">Các em</th></tr></thead>
      <tbody>
        {QUADRANT_ORDER.map((k) => (
          <tr key={k}>
            <th scope="row">{QUADRANTS[k].label}<div className="muted">{QUADRANTS[k].hint}</div></th>
            <td className="tabular">{fmtInt(groups[k].length)}</td>
            <td>
              {groups[k].length ? groups[k].map((p, i) => (
                <span key={p.user_id}>
                  {i > 0 && ", "}
                  <button type="button" className="link-btn" onClick={() => onPick?.(p.user_id)}>
                    {SHAPE_TEXT[p.level]} {p.name}
                  </button>
                </span>
              )) : "–"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function QuadrantChart({ courseId, admin = false, onPick }) {
  const screens = Grid.useBreakpoint();
  const { selected, select } = useSelectedStudent();
  const q = useClassView("quadrant", courseId, admin);
  const d = q.data;
  const groups = d ? quadrantGroups(d.points, d.x_split, d.y_split) : null;
  const pick = (id) => { select(id); onPick?.(id); };

  const maxX = d ? Math.max(d.x_split * 2, ...d.points.map((p) => p.x), 5) : 5;
  const data = d && {
    datasets: RISK_LEVELS.map((level) => {
      const pts = stackPoints(d.points.filter((p) => p.level === level));
      const isSel = (g) => g.members.some((m) => m.user_id === selected);
      return {
        label: RISK[level].label,
        data: pts.map((g) => ({ x: sqrtScale.to(g.x), y: g.y, g })),
        pointStyle: SHAPE[level],
        backgroundColor: pts.map((g) => (isSel(g) ? "#1f2937" : `${RISK[level].color}cc`)),
        borderColor: RISK[level].ink,
        borderWidth: 1,
        pointRadius: pts.map((g) => (isSel(g) ? 9 : g.members.length > 1 ? 8 : 6)),
        pointHoverRadius: 10,
      };
    }),
  };
  const options = d && {
    maintainAspectRatio: false,
    onClick: (_e, els, chart) => {
      const el = els[0];
      if (el) pick(chart.data.datasets[el.datasetIndex].data[el.index].g.members[0].user_id);
    },
    onHover: (e, els) => { e.native.target.style.cursor = els.length ? "pointer" : "default"; },
    plugins: {
      legend: { position: "top", align: "start", labels: { usePointStyle: true } },
      quadrantSplit: { xSplit: d.x_split, ySplit: d.y_split },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const g = ctx.raw.g;
            const head = `${fmtInt(g.x)} lượt / 14 ngày, nộp ${String(g.y).replace(".", ",")}% bài đã tới hạn`;
            if (g.members.length === 1) return ` ${g.members[0].name}: ${head}`;
            const names = g.members.slice(0, 8).map((m) => m.name).join(", ");
            return [` ${g.members.length} em: ${head}`, ` ${names}${g.members.length > 8 ? ", …" : ""}`, " (nhấn để mở em đầu; xem đủ ở thẻ Danh sách)"];
          },
        },
      },
    },
    scales: {
      x: axis({
        min: -0.35, max: sqrtScale.to(maxX * 1.08),
        title: { display: true, text: "Lượt truy cập 14 ngày (thang căn bậc hai)" },
        afterBuildTicks: (scale) => {
          scale.ticks = X_TICKS.filter((v) => v <= maxX * 1.08).map((v) => ({ value: sqrtScale.to(v) }));
        },
        ticks: { callback: (v) => fmtInt(Math.round(sqrtScale.from(v))) },
      }),
      y: axis({ min: -14, max: 116, title: { display: true, text: "% bài đã nộp (trên bài đã tới hạn)" },
        afterBuildTicks: (scale) => { scale.ticks = [0, 20, 40, 60, 80, 100].map((value) => ({ value })); },
        ticks: { callback: (v) => `${v}%` } }),
    },
  };

  const note = d && `Đường chia theo luật cảnh báo: ngang ở ${fmtInt(d.x_split)} lượt (50% trung vị lớp ${fmtInt(d.class_median_14d)} lượt, tối thiểu 1 lượt), dọc ở ${fmtInt(d.y_split)}% bài đã nộp.${d.excluded ? ` ${fmtInt(d.excluded)} em chưa có bài tới hạn, không hiển thị.` : ""} Hình chấm: ▲ Nguy cơ cao, ■ Cần lưu ý, ● An toàn; "×n" = n em trùng một điểm.`;

  return (
    <div data-role="quadrant">
      {q.error ? <div className="block-empty" role="alert">Không tải được biểu đồ 4 ô.</div> : !d ? <div className="block-empty">Đang tải…</div> : (
        <>
          <div className="block-conclusion" data-role="conclusion">{quadrantSummary(groups, d.excluded)}</div>
          {screens.md === false || !d.points.length ? <QuadrantTable groups={groups} onPick={pick} /> : (
            <div style={{ height: 440 }}>
              <Scatter data={data} options={options} plugins={[splitLines]} role="img"
                aria-label="Biểu đồ 4 ô: lượt truy cập 14 ngày và phần trăm bài đã nộp của từng em" />
            </div>
          )}
          <div className="block-note">{note}</div>
        </>
      )}
    </div>
  );
}

