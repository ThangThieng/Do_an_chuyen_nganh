/**
 * Thanh cấp xem. Cấp hiện tại tô đậm; nhấn cấp trên để quay lại. Học kỳ đi theo URL (?ay=…&sem=…).
 *  - Nhiều khoa: Toàn trường › Khoa › Môn học › Sinh viên.
 *  - Một khoa (dữ liệu thật Khoa CNTT – đề xuất H6, kế hoạch E4.06): Khoa › Bộ môn › Môn học › Sinh viên. Trang Tổng quan
 *    là cấp Khoa; trang Khoa (lọc ?dept=) là cấp Bộ môn.
 * dept: tên bộ môn đang xem (trang Khoa có ?dept=, trang Môn học lấy danh mục của môn).
 */
import { Link } from "react-router-dom";
import { useFilters } from "../api/hooks.js";
import { isSingleFaculty } from "./TermFilterBar.jsx";

const withDept = (search, dept) => (dept ? `${search}${search ? "&" : "?"}dept=${encodeURIComponent(dept)}` : search);

export default function LevelBreadcrumb({ level, faculty, course, dept, search = "" }) {
  const { data: filters } = useFilters();
  const single = isSingleFaculty(filters);
  const steps = single
    ? [
      { key: "school", label: filters.faculties[0].name, to: `/admin${search}` },
      { key: "faculty", label: dept ? `Bộ môn: ${dept}` : "Bộ môn",
        to: faculty ? `/admin/faculties/${faculty.id}${withDept(search, dept)}` : null },
      { key: "course", label: course?.name ?? "Môn học", to: course ? `/admin/courses/${course.id}${search}` : null },
      { key: "student", label: "Sinh viên", to: null },
    ]
    : [
      { key: "school", label: "Toàn trường", to: `/admin${search}` },
      { key: "faculty", label: faculty?.name ?? "Khoa", to: faculty ? `/admin/faculties/${faculty.id}${search}` : null },
      { key: "course", label: course?.name ?? "Môn học", to: course ? `/admin/courses/${course.id}${search}` : null },
      { key: "student", label: "Sinh viên", to: null },
    ];
  const current = steps.findIndex((s) => s.key === level);
  return (
    <nav className="level-crumb" aria-label="Cấp xem" data-role="level-crumb">
      {steps.map((s, i) => (
        <span key={s.key} className="level-step">
          {i > 0 && <span className="sep" aria-hidden>›</span>}
          {i < current && s.to ? <Link to={s.to}>{s.label}</Link>
            : <span className={i === current ? "on" : "off"} aria-current={i === current ? "page" : undefined}>{s.label}</span>}
        </span>
      ))}
    </nav>
  );
}
