/**
 * Trang Môn học của quản trị viên – chỉ xem (đề xuất mục 3.3): bố cục GIỐNG trang Cảnh báo của giảng viên (3.6) để người
 * xem không phải học hai cách đọc – mức + thanh 3 màu, lý do bị cảnh báo, "Em nào cần liên hệ trước?" (thêm thẻ "Tất cả
 * sinh viên"), tỷ lệ Nguy cơ cao theo tuần. Không có gửi tin và đổi luật (việc của giảng viên phụ trách).
 */
import { Alert, Col, Row, Tabs } from "antd";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { errorText } from "../../api/client.js";
import { useAdminRiskStudents, useAdminRiskSummary, useCourseStudents } from "../../api/hooks.js";
import QuadrantChart from "../../charts/QuadrantChart.jsx";
import { LevelCardsBlock, ReasonCombosBlock, groupCombos } from "../../components/ClassRiskBlocks.jsx";
import { PageQuestion, QuestionBlock } from "../../components/common.jsx";
import { CourseStudentsTable } from "../../components/CourseTables.jsx";
import CoverageBadge from "../../components/CoverageBadge.jsx";
import DataScopeLine from "../../components/DataScopeLine.jsx";
import LevelBreadcrumb from "../../components/LevelBreadcrumb.jsx";
import RiskOverviewPanel from "../../components/RiskOverviewPanel.jsx";
import RiskStudentTable, { INITIAL_TABLE_STATE, studentParams } from "../../components/RiskStudentTable.jsx";
import StudentDetailModal from "../../components/StudentDetailModal.jsx";
import { SelectedStudentProvider } from "../../utils/selectedStudent.jsx";
import useStudentParam from "../../utils/useStudentParam.js";
import useTerm from "../../utils/useTerm.js";

export default function AdminCourse() {
  const { courseId } = useParams();
  const { term, search } = useTerm();
  const [table, setTable] = useState(INITIAL_TABLE_STATE);
  const [openUser, setOpenUser, closeUser] = useStudentParam();
  const update = (patch) => setTable((s) => ({ ...s, ...patch }));
  const summary = useAdminRiskSummary(courseId);
  const students = useAdminRiskStudents(courseId, studentParams(table));
  const header = useCourseStudents(courseId, { page: 1, page_size: 1 }).data?.course;
  const sum = summary.data;
  const toggleLevel = (level) => update({
    levels: table.levels.includes(level) ? table.levels.filter((l) => l !== level) : [...table.levels, level],
    page: { ...table.page, current: 1 },
  });

  if (summary.error) {
    return <Alert type="error" showIcon message="Không mở được môn học" description={errorText(summary.error)} />;
  }
  const courseName = header ? `${header.shortname} – ${header.fullname}` : "Môn học";
  const comboText = groupCombos(sum?.reason_combos).find((r) => r.key === table.combo)?.label;
  return (
    <SelectedStudentProvider>
      <LevelBreadcrumb level={openUser ? "student" : "course"} search={search}
        faculty={header ? { id: header.faculty_id, name: header.faculty_name } : undefined}
        dept={header?.category_name}
        course={{ id: courseId, name: courseName }} />
      <PageQuestion scope={<span style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <CoverageBadge criteria={sum?.criteria} /><DataScopeLine /></span>}>Em nào trong lớp cần giúp, vì sao?</PageQuestion>
      <Row gutter={[16, 16]}>
        <Col xs={24} xl={12}>
          <LevelCardsBlock sum={sum} levels={table.levels} onToggleLevel={toggleLevel} />
        </Col>
        <Col xs={24} xl={12}>
          <ReasonCombosBlock sum={sum} active={table.combo}
            onPick={(combo) => update({ combo, page: { ...table.page, current: 1 } })} />
        </Col>
        <Col span={24}>
          <QuestionBlock question="Em nào cần liên hệ trước?" bare testId="bang-canh-bao">
            <Tabs items={[
              { key: "risk", label: "Bảng cảnh báo", children: (
                <RiskStudentTable state={table} setState={update} data={students.data} loading={students.isFetching}
                  onOpen={setOpenUser} rule={sum?.rule} criteria={sum?.criteria} comboLabelText={comboText} />) },
              { key: "quadrant", label: "Biểu đồ 4 ô", children: <QuadrantChart admin courseId={courseId} onPick={setOpenUser} /> },
              { key: "all", label: "Tất cả sinh viên", children: <CourseStudentsTable courseId={courseId} onPick={setOpenUser} /> },
            ]} />
          </QuestionBlock>
        </Col>
        <Col span={24}>
          <RiskOverviewPanel question="Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần?" showBar={false}
            loading={!sum} courseId={courseId} trend={{ term, courseId: Number(courseId) }}
            footnote={sum ? `Luật cảnh báo: ${sum.rule?.scope === "COURSE" ? `riêng của môn (${sum.rule.label})` : "mặc định của trường"}.` : undefined} />
        </Col>
      </Row>
      {openUser && <StudentDetailModal readOnly courseId={courseId} userId={openUser} onClose={closeUser} />}
    </SelectedStudentProvider>
  );
}
