import React, { useMemo, useRef, useState } from "react";
import { Button } from "../ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";
import { AlertTriangle, BarChart3, Download, TrendingUp, Users, Award, FileText, Copy, Check, Upload, FileUp } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import type { AnalysisResult } from "../../types";

interface Props {
  results: AnalysisResult[];
  onBack: () => void;
  onReset: () => void;
}

export default function Step4Results({ results, onBack, onReset }: Props) {
  const [activeTab, setActiveTab] = useState(0);
  const [copied, setCopied] = useState(false);
  const [syllabusFile, setSyllabusFile] = useState<File | null>(null);
  const [evalFile, setEvalFile] = useState<File | null>(null);
  const [enhancedReport, setEnhancedReport] = useState("");
  const [reportCopied, setReportCopied] = useState(false);
  const syllabusRef = useRef<HTMLInputElement>(null);
  const evalRef = useRef<HTMLInputElement>(null);
  const result = results[activeTab];
  const primaryStat = result?.stats[0];
  const underperformingPreview = useMemo(
    () => result?.underperformingStudents.slice(0, 10) ?? [],
    [result]
  );

  const exportCsv = () => {
    const lines: string[] = [];
    results.forEach((r) => {
      lines.push(`\n[${r.subjectName}]`);
      lines.push("항목,만점,평균,중앙값,표준편차,최소,최대,상(%),중(%),하(%),중이상비율(%),달성여부");
      r.stats.forEach((s) => {
        lines.push(
          `${s.column},${s.maxScore},${s.mean},${s.median},${s.std},${s.min},${s.max},${s.highRate},${s.midRate},${s.lowRate},${s.achievementRate},${s.achievementMet ? "충족" : "미달"}`
        );
      });
    });
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `성적분석_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportReport = () => {
    if (!result) return;
    const blob = new Blob([result.reportDraft], {
      type: "text/plain;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${result.subjectName}_강의개선보고서_초안.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyReport = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.reportDraft);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const generateEnhancedReport = () => {
    if (!result || !primaryStat) return;
    const now = new Date();
    const dateStr = `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일`;

    const poSection =
      result.poSummaries.length > 0
        ? [
            "",
            "4. 프로그램학습성과(PO) 달성도",
            ...result.poSummaries.map(
              (po) =>
                `  - ${po.poCode}: 평균 ${po.mean}점, 달성률 ${po.achievementRate}% → ${po.achievementMet ? "충족" : "미달"}`
            ),
            ...result.poSummaries
              .filter((po) => !po.achievementMet)
              .map(
                (po) =>
                  `  → ${po.poCode}는 달성 기준에 미달하였으므로 관련 학습활동 및 평가 방법의 보완이 필요하다.`
              ),
          ]
        : [];

    const sectionPart = result.sectionSummaries.length > 0
      ? [
          "",
          `${result.poSummaries.length > 0 ? "5" : "4"}. 분반별 성적 현황`,
          ...result.sectionSummaries.map(
            (s) => `  - ${s.section}: ${s.studentCount}명, 평균 ${s.mean}점, 달성률 ${s.achievementRate}%, 미달성자 ${s.below60Count}명`
          ),
        ]
      : [];

    const nextNum = result.poSummaries.length > 0
      ? (result.sectionSummaries.length > 0 ? 6 : 5)
      : (result.sectionSummaries.length > 0 ? 5 : 4);

    const lines = [
      "═══════════════════════════════════════════",
      "              강의개선보고서",
      "═══════════════════════════════════════════",
      "",
      `작성일: ${dateStr}`,
      `교과목명: ${result.subjectName}`,
      `수강인원: ${result.totalStudents}명`,
      syllabusFile ? `강의계획서: ${syllabusFile.name}` : `강의계획서: (미첨부)`,
      evalFile ? `강의평가 결과: ${evalFile.name}` : `강의평가 결과: (미첨부)`,
      "",
      "───────────────────────────────────────────",
      "",
      "1. 교과목 개요",
      `본 보고서는 ${result.subjectName} 교과목의 성적분석 결과를 바탕으로 강의 운영을 점검하고, 차년도 강의 개선 방향을 제시하기 위해 작성되었다.`,
      "",
      "2. 성적분석 결과",
      `  - 수강인원: ${result.totalStudents}명`,
      `  - 평균: ${primaryStat.mean}점 (만점: ${primaryStat.maxScore}점)`,
      `  - 중앙값: ${primaryStat.median}점`,
      `  - 표준편차: ${primaryStat.std}`,
      `  - 성취수준 분포: 상 ${primaryStat.highRate}% / 중 ${primaryStat.midRate}% / 하 ${primaryStat.lowRate}%`,
      `  - 달성률(중 이상 비율): ${primaryStat.achievementRate}% → ${primaryStat.achievementMet ? "기준 충족" : "기준 미달"}`,
      "",
      "3. 미달성자 현황 및 지도 계획",
      result.underperformingStudents.length > 0
        ? `미달성 학생은 총 ${result.underperformingStudents.length}명으로 확인되었다. 해당 학생에 대해서는 성취수준 미달 영역을 중심으로 개별 상담, 보충학습 자료 제공, 재지도 및 학습 점검을 실시할 필요가 있다.`
        : `미달성 학생은 확인되지 않았으며, 전체 학생이 최소 성취수준 이상을 달성한 것으로 나타났다.`,
      ...poSection,
      ...sectionPart,
      "",
      `${nextNum}. 강의평가 결과 반영`,
      evalFile
        ? `첨부된 강의평가 결과(${evalFile.name})를 참고하여, 학생 피드백 중 주요 개선 요구사항을 아래에 정리한다.`
        : `강의평가 결과가 첨부되지 않았습니다. 강의평가 파일을 업로드하면 이 항목이 자동 반영됩니다.`,
      "  - (강의평가 주요 피드백을 여기에 작성해주세요)",
      "",
      `${nextNum + 1}. 차년도 강의개선 계획`,
      primaryStat.achievementMet
        ? `전반적인 달성률은 기준을 충족하였으나, 하 수준 학생군에 대한 조기 발견과 피드백 체계를 강화하여 학습격차를 줄일 필요가 있다. 차년도에는 다음과 같은 개선을 계획한다.`
        : `달성률이 기준에 미달한 만큼, 차년도에는 다음과 같은 개선을 계획한다.`,
      "  1) 취약영역 중심 수업 내용 재구성",
      "  2) 형성평가 강화 및 중간 피드백 제공",
      "  3) 미달성 학생 대상 보충학습 프로그램 운영",
      "  4) 평가 도구 적절성 검토 및 개선",
      syllabusFile
        ? `  5) 강의계획서(${syllabusFile.name}) 기반 학습목표-평가 정합성 점검`
        : "  5) 강의계획서 기반 학습목표-평가 정합성 점검",
      "",
      "───────────────────────────────────────────",
      `작성자: _______________     서명: _______________`,
      `작성일: ${dateStr}`,
    ];

    setEnhancedReport(lines.join("\n"));
  };

  const copyEnhancedReport = async () => {
    await navigator.clipboard.writeText(enhancedReport);
    setReportCopied(true);
    window.setTimeout(() => setReportCopied(false), 1500);
  };

  const downloadEnhancedReport = () => {
    if (!enhancedReport || !result) return;
    const blob = new Blob([enhancedReport], {
      type: "text/plain;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${result.subjectName}_강의개선보고서.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!result) return null;

  return (
    <div className="space-y-4">
      {/* 과목 탭 */}
      {results.length > 1 && (
        <div className="flex gap-1 overflow-x-auto pb-1">
          {results.map((r, i) => (
            <button
              key={r.subjectName}
              onClick={() => setActiveTab(i)}
              className={`px-4 py-2 rounded-t-lg text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                i === activeTab
                  ? "bg-white border border-b-0 border-gray-200 text-blue-700"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {r.subjectName}
            </button>
          ))}
        </div>
      )}

      {/* 요약 카드 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SummaryCard
          icon={<Users className="w-5 h-5 text-blue-600" />}
          label="수강생"
          value={`${result.totalStudents}명`}
        />
        <SummaryCard
          icon={<TrendingUp className="w-5 h-5 text-emerald-600" />}
          label="평균"
          value={`${primaryStat?.mean ?? "-"}점`}
        />
        <SummaryCard
          icon={<Award className="w-5 h-5 text-amber-600" />}
          label="달성률(중 이상)"
          value={`${primaryStat?.achievementRate ?? "-"}%`}
          hint={primaryStat?.achievementMet ? "기준 충족" : "기준 미달"}
        />
        <SummaryCard
          icon={<AlertTriangle className="w-5 h-5 text-rose-600" />}
          label="미달성자"
          value={`${result.underperformingStudents.length}명`}
          hint="60점 미만"
        />
      </div>

      {/* 상세 통계 테이블 */}
      <Card>
        <CardHeader>
          <CardTitle>📊 {result.subjectName} 상세 통계</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="bg-gray-50">
                  <th className="px-4 py-2 text-left font-medium text-gray-600">항목</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">만점</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">평균</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">중앙값</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">표준편차</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">최솟값</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">최댓값</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">상</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">중</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">하</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">달성률</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-600">판정</th>
                </tr>
              </thead>
              <tbody>
                {result.stats.map((s) => (
                  <tr key={s.column} className="border-t border-gray-100">
                    <td className="px-4 py-2 font-medium">{s.column}</td>
                    <td className="px-4 py-2 text-right text-gray-500">{s.maxScore}</td>
                    <td className="px-4 py-2 text-right">{s.mean}</td>
                    <td className="px-4 py-2 text-right">{s.median}</td>
                    <td className="px-4 py-2 text-right">{s.std}</td>
                    <td className="px-4 py-2 text-right">{s.min}</td>
                    <td className="px-4 py-2 text-right">{s.max}</td>
                    <td className="px-4 py-2 text-right">{s.highRate}%</td>
                    <td className="px-4 py-2 text-right">{s.midRate}%</td>
                    <td className="px-4 py-2 text-right">{s.lowRate}%</td>
                    <td className="px-4 py-2 text-right font-medium">{s.achievementRate}%</td>
                    <td className={`px-4 py-2 text-right font-semibold ${s.achievementMet ? "text-emerald-600" : "text-rose-600"}`}>
                      {s.achievementMet ? "충족" : "미달"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* 점수 분포 차트 */}
      <Card>
        <CardHeader>
          <CardTitle>📈 점수 분포 ({result.scoreColumns[0]})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={result.distribution}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="range" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="count" name="학생 수" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* PO별 달성도 */}
      {result.poSummaries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>🎯 PO별 달성도 분석</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-2 text-left font-medium text-gray-600">PO</th>
                    <th className="px-4 py-2 text-left font-medium text-gray-600">연결 컬럼</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">만점</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">학생 수</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">평균</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">상</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">중</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">하</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">달성률</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">판정</th>
                  </tr>
                </thead>
                <tbody>
                  {result.poSummaries.map((po) => (
                    <tr key={po.poCode} className="border-t border-gray-100">
                      <td className="px-4 py-2 font-semibold text-indigo-700">{po.poCode}</td>
                      <td className="px-4 py-2 text-xs text-gray-500">{po.linkedColumns.join(", ")}</td>
                      <td className="px-4 py-2 text-right text-gray-500">{po.maxScore}</td>
                      <td className="px-4 py-2 text-right">{po.studentCount}명</td>
                      <td className="px-4 py-2 text-right">{po.mean}</td>
                      <td className="px-4 py-2 text-right">{po.highRate}%</td>
                      <td className="px-4 py-2 text-right">{po.midRate}%</td>
                      <td className="px-4 py-2 text-right">{po.lowRate}%</td>
                      <td className="px-4 py-2 text-right font-medium">{po.achievementRate}%</td>
                      <td className={`px-4 py-2 text-right font-semibold ${po.achievementMet ? "text-emerald-600" : "text-rose-600"}`}>
                        {po.achievementMet ? "충족" : "미달"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 분반별 요약 */}
      {result.sectionSummaries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>🏫 분반별 요약</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-2 text-left font-medium text-gray-600">분반</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">학생 수</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">평균</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">달성률</th>
                    <th className="px-4 py-2 text-right font-medium text-gray-600">미달성자</th>
                  </tr>
                </thead>
                <tbody>
                  {result.sectionSummaries.map((section) => (
                    <tr key={section.section} className="border-t border-gray-100">
                      <td className="px-4 py-2 font-medium">{section.section}</td>
                      <td className="px-4 py-2 text-right">{section.studentCount}명</td>
                      <td className="px-4 py-2 text-right">{section.mean}</td>
                      <td className="px-4 py-2 text-right">{section.achievementRate}%</td>
                      <td className="px-4 py-2 text-right">{section.below60Count}명</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 미달성자 관리 */}
      <Card>
        <CardHeader>
          <CardTitle>🚨 미달성자 관리 ({result.underperformingStudents.length}명)</CardTitle>
        </CardHeader>
        <CardContent>
          {result.underperformingStudents.length === 0 ? (
            <p className="text-sm text-emerald-700">60점 미만 학생이 없어 개별 미달성자 관리는 필요하지 않습니다.</p>
          ) : (
            <>
              <p className="text-sm text-gray-600 mb-3">
                우선 관리 대상 학생입니다. 개별 상담, 보충학습, 재평가 안내 근거로 활용할 수 있어요.
              </p>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-4 py-2 text-left font-medium text-gray-600">이름</th>
                      <th className="px-4 py-2 text-left font-medium text-gray-600">학번</th>
                      <th className="px-4 py-2 text-left font-medium text-gray-600">분반</th>
                      <th className="px-4 py-2 text-right font-medium text-gray-600">점수</th>
                      <th className="px-4 py-2 text-left font-medium text-gray-600">파일</th>
                    </tr>
                  </thead>
                  <tbody>
                    {underperformingPreview.map((student) => (
                      <tr key={`${student.studentId}-${student.fileName}`} className="border-t border-gray-100">
                        <td className="px-4 py-2 font-medium">{student.name}</td>
                        <td className="px-4 py-2">{student.studentId}</td>
                        <td className="px-4 py-2">{student.classSection}</td>
                        <td className="px-4 py-2 text-right text-rose-600 font-semibold">{student.score}</td>
                        <td className="px-4 py-2 text-xs text-gray-500">{student.fileName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {result.underperformingStudents.length > underperformingPreview.length && (
                <p className="text-xs text-gray-500 mt-2">
                  상위 {underperformingPreview.length}명만 표시했습니다. CSV로 전체 분석 결과를 내보내 추가 정리할 수 있어요.
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* 성적분석 초안 */}
      <Card>
        <CardHeader>
          <CardTitle>📝 성적분석 초안</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-gray-600">
              성적분석 결과를 바탕으로 바로 붙여넣을 수 있는 초안입니다. 표현만 다듬어서 활용하면 돼요.
            </p>
            <Button variant="outline" onClick={copyReport}>
              {copied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
              {copied ? "복사됨" : "초안 복사"}
            </Button>
          </div>
          <textarea
            readOnly
            value={result.reportDraft}
            className="w-full min-h-56 rounded-lg border border-gray-300 bg-gray-50 p-3 text-sm leading-6 text-gray-800"
          />
        </CardContent>
      </Card>

      {/* 강의개선보고서 */}
      <Card>
        <CardHeader>
          <CardTitle>📋 강의개선보고서</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600">
            강의계획서와 강의평가 결과를 첨부하면, 현재 성적분석 결과와 합쳐서 강의개선보고서 초안을 생성합니다.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-lg border border-dashed border-gray-300 p-4 text-center">
              <FileUp className="w-6 h-6 text-gray-400 mx-auto mb-2" />
              <p className="text-xs text-gray-500 mb-2">강의계획서 (PDF/DOCX)</p>
              <input
                ref={syllabusRef}
                type="file"
                accept=".pdf,.docx,.doc"
                className="hidden"
                onChange={(e) => setSyllabusFile(e.target.files?.[0] ?? null)}
              />
              {syllabusFile ? (
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs text-emerald-700 bg-emerald-50 px-2 py-1 rounded">
                    {syllabusFile.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => { setSyllabusFile(null); if (syllabusRef.current) syllabusRef.current.value = ""; }}
                    className="text-xs text-gray-400 hover:text-rose-500 cursor-pointer"
                  >
                    삭제
                  </button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => syllabusRef.current?.click()}
                >
                  <Upload className="w-3.5 h-3.5 mr-1" /> 파일 선택
                </Button>
              )}
            </div>

            <div className="rounded-lg border border-dashed border-gray-300 p-4 text-center">
              <FileUp className="w-6 h-6 text-gray-400 mx-auto mb-2" />
              <p className="text-xs text-gray-500 mb-2">강의평가 결과 (PDF/DOCX)</p>
              <input
                ref={evalRef}
                type="file"
                accept=".pdf,.docx,.doc"
                className="hidden"
                onChange={(e) => setEvalFile(e.target.files?.[0] ?? null)}
              />
              {evalFile ? (
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs text-emerald-700 bg-emerald-50 px-2 py-1 rounded">
                    {evalFile.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => { setEvalFile(null); if (evalRef.current) evalRef.current.value = ""; }}
                    className="text-xs text-gray-400 hover:text-rose-500 cursor-pointer"
                  >
                    삭제
                  </button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => evalRef.current?.click()}
                >
                  <Upload className="w-3.5 h-3.5 mr-1" /> 파일 선택
                </Button>
              )}
            </div>
          </div>

          <Button
            onClick={generateEnhancedReport}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3"
          >
            <FileText className="w-5 h-5 mr-2" />
            보고서 생성
          </Button>

          {enhancedReport && (
            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
                <Button variant="outline" size="sm" onClick={copyEnhancedReport}>
                  {reportCopied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
                  {reportCopied ? "복사됨" : "보고서 복사"}
                </Button>
                <Button variant="outline" size="sm" onClick={downloadEnhancedReport}>
                  <Download className="w-4 h-4 mr-1" /> TXT 다운로드
                </Button>
              </div>
              <textarea
                readOnly
                value={enhancedReport}
                className="w-full min-h-80 rounded-lg border border-gray-300 bg-gray-50 p-3 text-sm leading-6 text-gray-800 font-mono"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* 버튼 */}
      <div className="flex justify-between pt-2">
        <Button variant="outline" onClick={onBack}>
          ← 매핑 수정
        </Button>
        <div className="flex gap-2 flex-wrap justify-end">
          <Button variant="outline" onClick={exportCsv}>
            <Download className="w-4 h-4 mr-1" /> CSV 내보내기
          </Button>
          <Button variant="outline" onClick={exportReport}>
            <FileText className="w-4 h-4 mr-1" /> 보고서 초안 저장
          </Button>
          <Button onClick={onReset}>새 분석 시작</Button>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="pt-4 pb-4 flex items-center gap-3">
        {icon}
        <div>
          <p className="text-xs text-gray-500">{label}</p>
          <p className="text-lg font-bold">{value}</p>
          {hint && <p className="text-[11px] text-gray-400 mt-0.5">{hint}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
