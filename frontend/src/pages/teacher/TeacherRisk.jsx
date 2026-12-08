/**
 * GV – Cảnh báo (đề xuất mục 3.6): câu hỏi chính "Em nào trong lớp cần giúp, vì sao?"
 *   0 huy hiệu độ phủ tiêu chí + phạm vi → 1 "Lớp có bao nhiêu em cần giúp?" (3 thẻ + thanh 3 màu, B1)
 *   → 2 "Các em bị cảnh báo vì lý do gì?" (B5, R1 bỏ biểu đồ tròn) → 3 "Em nào cần liên hệ trước?" (bảng)
 *   (thẻ chuyển Danh sách / Biểu đồ 4 ô – M3, E6.04)
 *   → 4 "Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần?" (B2, H4 – chuyển xuống dưới bảng).
 */
import { Alert, App, Button, Col, Dropdown, Row, Tabs } from "antd";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { downloadFile, errorMessage, errorText } from "../../api/client.js";
import { useRiskStudents, useRiskSummary } from "../../api/hooks.js";
import QuadrantChart from "../../charts/QuadrantChart.jsx";
import { LevelCardsBlock, ReasonCombosBlock, groupCombos } from "../../components/ClassRiskBlocks.jsx";
import { PageQuestion, QuestionBlock } from "../../components/common.jsx";
import CoverageBadge from "../../components/CoverageBadge.jsx";
import DataScopeLine from "../../components/DataScopeLine.jsx";
import RiskOverviewPanel from "../../components/RiskOverviewPanel.jsx";
import RiskStudentTable, { INITIAL_TABLE_STATE, studentParams } from "../../components/RiskStudentTable.jsx";
import StudentDetailModal from "../../components/StudentDetailModal.jsx";
import { SelectedStudentProvider } from "../../utils/selectedStudent.jsx";
import useStudentParam from "../../utils/useStudentParam.js";

export default function TeacherRisk() {
  const { courseId } = useParams();
  const { message } = App.useApp();
  const [table, setTable] = useState(INITIAL_TABLE_STATE);
  const [openUser, setOpenUser, closeUser] = useStudentParam();
  const [exporting, setExporting] = useState(false);
  const update = (patch) => setTable((s) => ({ ...s, ...patch }));

  const summary = useRiskSummary(courseId);
  const students = useRiskStudents(courseId, studentParams(table));
  const sum = summary.data;
  const rule = sum?.rule;
  const toggleLevel = (level) => update({
    levels: table.levels.includes(level) ? table.levels.filter((l) => l !== level) : [...table.levels, level],
    page: { ...table.page, current: 1 },
  });

  async function onExport({ key }) {
    setExporting(true);
    try {
      const riskLevel = table.levels.length === 1 ? table.levels[0] : undefined;
      const name = await downloadFile(`/teacher/courses/${courseId}/export`, { format: key, risk_level: riskLevel }, `canh_bao.${key}`);
      message.success(`Đã tải ${name}`);
    } catch (err) {
      message.error(await errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  if (summary.error) {
    return <Alert type="error" showIcon message="Không mở được môn học" description={errorText(summary.error)} />;
  }
  const comboText = groupCombos(sum?.reason_combos).find((r) => r.key === table.combo)?.label;

  return (
    <SelectedStudentProvider>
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
              { key: "list", label: "Danh sách", children: (
                <RiskStudentTable state={table} setState={update} data={students.data} loading={students.isFetching}
                  onOpen={setOpenUser} rule={rule} criteria={sum?.criteria} comboLabelText={comboText}
                  toolbarExtra={(
                    <Dropdown menu={{ items: [{ key: "xlsx", label: "Excel (.xlsx)" }, { key: "pdf", label: "PDF" }], onClick: onExport }}>
                      <Button loading={exporting}>Xuất danh sách</Button>
                    </Dropdown>
                  )} />) },
              { key: "quadrant", label: "Biểu đồ 4 ô", children: <QuadrantChart courseId={courseId} onPick={setOpenUser} /> },
            ]} />
          </QuestionBlock>
        </Col>

        <Col span={24}>
          <RiskOverviewPanel question="Tỷ lệ Nguy cơ cao của lớp thay đổi thế nào qua các tuần?" showBar={false}
            trend={{ teacherCourseId: courseId }} courseId={courseId} loading={!sum} />
        </Col>
      </Row>
      {openUser && <StudentDetailModal courseId={courseId} userId={openUser} onClose={closeUser} />}
    </SelectedStudentProvider>
  );
}
