import React, { useEffect, useState } from "react";
import Step1Subject from "./components/steps/Step1Subject";
import Step2Upload from "./components/steps/Step2Upload";
import Step3Mapping from "./components/steps/Step3Mapping";
import Step4Results from "./components/steps/Step4Results";
import { analyzeSubject, mergeNormalizedRows } from "./lib/analysis";
import type { AnalysisResult, Step, SubjectConfig } from "./types";

export default function App() {
  const [step, setStep] = useState<Step>(1);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [configs, setConfigs] = useState<SubjectConfig[]>([]);
  const [results, setResults] = useState<AnalysisResult[]>([]);

  useEffect(() => {
    setConfigs((previousConfigs) => {
      const configMap = new Map(previousConfigs.map((config) => [config.name, config]));
      return subjects.map((subject) => configMap.get(subject) ?? { name: subject, files: [] });
    });
  }, [subjects]);

  const isMapped = (file: SubjectConfig["files"][number]) =>
    Boolean(file.mapping.nameColumn) &&
    Boolean(file.mapping.studentIdColumn) &&
    file.mapping.scoreColumns.length > 0;

  const runAnalysis = () => {
    const analysisResults = configs
      .map((config) => {
        const mappedFiles = config.files.filter(isMapped);
        if (mappedFiles.length === 0) return null;
        const merged = mergeNormalizedRows(mappedFiles);
        return analyzeSubject(config.name, merged.rows, merged.scoreColumns, merged.maxScores);
      })
      .filter((r): r is AnalysisResult => r !== null);

    setResults(analysisResults);
    setStep(4);
  };

  const runSingleFileAnalysis = (subjectName: string, fileId: string) => {
    const config = configs.find((c) => c.name === subjectName);
    const file = config?.files.find((f) => f.id === fileId);
    if (!config || !file || !isMapped(file)) return;

    const merged = mergeNormalizedRows([file]);
    const result = analyzeSubject(config.name, merged.rows, merged.scoreColumns, merged.maxScores);
    setResults([result]);
    setStep(4);
  };

  const reset = () => {
    setStep(1);
    setSubjects([]);
    setConfigs([]);
    setResults([]);
  };

  return (
    <div className="min-h-screen bg-transparent">
      <header className="sticky top-0 z-10 px-3 pt-3">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between rounded-2xl border-2 border-black bg-[var(--yellow)] shadow-[6px_6px_0_0_rgba(0,0,0,0.95)]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gray-700">Seoil Nursing · Accreditation Tool</p>
            <h1 className="text-lg sm:text-xl font-black text-gray-900">
              🎓 간호교육인증평가 성적분석
            </h1>
          </div>
          <span className="text-xs font-semibold text-gray-700 rounded-full border-2 border-black bg-white px-3 py-1">서일대학교 간호학과</span>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 pt-6 pb-2">
        <div className="mb-3 rounded-2xl border-2 border-black bg-white px-4 py-3 shadow-[6px_6px_0_0_rgba(0,0,0,0.95)]">
          <p className="text-sm font-semibold text-gray-800">성적 파일 업로드 → 컬럼 매핑 → PO 연결 → 달성도/보고서 초안까지 한 번에 보는 실무형 도구</p>
        </div>
        <div className="flex items-center gap-1 mb-6 rounded-2xl border-2 border-black bg-white px-4 py-4 shadow-[6px_6px_0_0_rgba(0,0,0,0.95)]">
          {(
            [
              [1, "과목 선택"],
              [2, "파일 업로드"],
              [3, "컬럼 매핑"],
              [4, "분석 결과"],
            ] as const
          ).map(([num, label]) => (
            <React.Fragment key={num}>
              {num > 1 && (
                <div
                  className={`flex-1 h-0.5 ${
                    step >= num ? "bg-blue-600" : "bg-gray-200"
                  }`}
                />
              )}
              <div className="flex items-center gap-1.5">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                    step >= num
                      ? "bg-blue-600 text-white"
                      : "bg-gray-200 text-gray-500"
                  }`}
                >
                  {num}
                </div>
                <span
                  className={`text-xs hidden sm:inline ${
                    step >= num ? "text-blue-700 font-medium" : "text-gray-400"
                  }`}
                >
                  {label}
                </span>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-4 pb-12">
        {step === 1 && (
          <Step1Subject
            subjects={subjects}
            onUpdate={setSubjects}
            onNext={() => setStep(2)}
          />
        )}
        {step === 2 && (
          <Step2Upload
            subjects={subjects}
            configs={configs}
            onUpdate={setConfigs}
            onNext={() => setStep(3)}
            onBack={() => setStep(1)}
          />
        )}
        {step === 3 && (
          <Step3Mapping
            configs={configs}
            onUpdate={setConfigs}
            onNext={runAnalysis}
            onBack={() => setStep(2)}
            onAnalyzeSingle={runSingleFileAnalysis}
          />
        )}
        {step === 4 && (
          <Step4Results
            results={results}
            onBack={() => setStep(3)}
            onReset={reset}
          />
        )}
      </main>
    </div>
  );
}
