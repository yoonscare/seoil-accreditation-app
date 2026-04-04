import React, { useRef, useState } from "react";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { createEmptyMapping, detectUnmaskedNames } from "../../lib/analysis";
import { parseFile } from "../../lib/parse";
import type { SubjectConfig, UploadedFileConfig } from "../../types";

interface Props {
  subjects: string[];
  configs: SubjectConfig[];
  onUpdate: (configs: SubjectConfig[]) => void;
  onNext: () => void;
  onBack: () => void;
}

function buildFileId(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}`;
}

function replaceFiles(existingFiles: UploadedFileConfig[], nextFiles: UploadedFileConfig[]) {
  const fileMap = new Map(existingFiles.map((file) => [file.id, file]));
  nextFiles.forEach((file) => fileMap.set(file.id, file));
  return Array.from(fileMap.values());
}

export default function Step2Upload({
  subjects,
  configs,
  onUpdate,
  onNext,
  onBack,
}: Props) {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unmaskedWarnings, setUnmaskedWarnings] = useState<Record<string, string[]>>({});
  const [privacyChecks, setPrivacyChecks] = useState<Record<string, boolean[]>>({});
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const getConfigFor = (subjectName: string) =>
    configs.find((config) => config.name === subjectName) ?? {
      name: subjectName,
      files: [],
    };

  const handleFiles = async (subjectName: string, files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setLoading(subjectName);
    setError(null);

    try {
      const parsedFiles = await Promise.all(
        fileArray.map(async (file) => {
          const parsed = await parseFile(file);
          const fileId = buildFileId(file);

          const guessedNameColumn = parsed.headers.find((key) => {
            const label = (parsed.headerLabels[key] ?? "").toLowerCase();
            return ["이름", "성명", "name", "학생명"].includes(label);
          });

          if (guessedNameColumn) {
            const unmasked = detectUnmaskedNames(parsed.rows, guessedNameColumn);
            setUnmaskedWarnings((previous) => {
              if (unmasked.length === 0) {
                const next = { ...previous };
                delete next[fileId];
                return next;
              }

              return { ...previous, [fileId]: unmasked };
            });
          }

          const uploadedFile: UploadedFileConfig = {
            id: fileId,
            subjectName,
            file,
            fileName: file.name,
            headers: parsed.headers,
            headerLabels: parsed.headerLabels,
            rows: parsed.rows,
            previewRows: parsed.previewRows,
            mapping: createEmptyMapping(),
            detectedMaxScores: parsed.detectedMaxScores,
          };

          return uploadedFile;
        })
      );

      const nextConfigs = configs.map((config) =>
        config.name === subjectName
          ? { ...config, files: replaceFiles(config.files, parsedFiles) }
          : config
      );

      onUpdate(nextConfigs);
    } catch (caughtError) {
      const message =
        caughtError instanceof Error ? caughtError.message : "파일 파싱 실패";
      setError(message);
    } finally {
      setLoading(null);
    }
  };

  const removeFile = (subjectName: string, fileId: string) => {
    onUpdate(
      configs.map((config) =>
        config.name === subjectName
          ? { ...config, files: config.files.filter((file) => file.id !== fileId) }
          : config
      )
    );

    setUnmaskedWarnings((previous) => {
      const next = { ...previous };
      delete next[fileId];
      return next;
    });
  };

  const togglePrivacyCheck = (subjectName: string, index: number) => {
    setPrivacyChecks((previous) => {
      const nextChecks = previous[subjectName]
        ? [...previous[subjectName]]
        : [false, false, false];
      nextChecks[index] = !nextChecks[index];
      return { ...previous, [subjectName]: nextChecks };
    });
  };

  const allUploaded = subjects.every((subject) => getConfigFor(subject).files.length > 0);

  return (
    <div className="space-y-4">
      <Card className="border-amber-300 bg-amber-50">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-3 flex-1">
              <p className="font-semibold text-amber-800">
                ⚠️ 개인정보 보호를 위해 원본이 아닌 마스킹된 사본 파일을 업로드해주세요.
              </p>

              <div className="bg-white/80 rounded-lg p-4 space-y-3">
                <p className="text-sm font-medium text-gray-700">
                  📋 엑셀 마스킹 절차 (예시 — 셀 위치는 파일마다 다를 수 있습니다)
                </p>
                <ol className="list-decimal list-inside text-sm text-gray-600 space-y-1.5">
                  <li>원본 파일을 <strong>사본으로 저장</strong>합니다</li>
                  <li>이름/학번 열 <strong>옆에 새 열을 추가</strong>합니다</li>
                  <li>
                    새 열에 마스킹 함수를 적용합니다:
                    <div className="mt-1.5 ml-4 space-y-1">
                      <div className="flex items-start gap-2 text-sm">
                        <span className="text-gray-500 shrink-0">이름 예시:</span>
                        <code className="bg-gray-100 px-2 py-0.5 rounded text-xs font-mono text-gray-800">
                          =LEFT(F5,1)&amp;REPT("*",LEN(F5)-1)
                        </code>
                        <span className="text-gray-400">→ 김민수 → 김**</span>
                      </div>
                      <div className="flex items-start gap-2 text-sm">
                        <span className="text-gray-500 shrink-0">학번 예시:</span>
                        <code className="bg-gray-100 px-2 py-0.5 rounded text-xs font-mono text-gray-800">
                          =LEFT(D5,4)&amp;REPT("*",LEN(D5)-4)
                        </code>
                        <span className="text-gray-400">→ 20241234 → 2024****</span>
                      </div>
                    </div>
                  </li>
                  <li>
                    마스킹된 열을 선택 → <strong>값으로 붙여넣기</strong> 해서 함수가 아닌 일반
                    텍스트로 고정합니다
                  </li>
                  <li>
                    그 다음에 <strong>원본 이름/학번 열을 삭제</strong>합니다 (값으로
                    붙여넣기 전에 삭제하면 참조가 깨질 수 있습니다)
                  </li>
                  <li>마스킹된 사본 파일을 아래에 업로드합니다</li>
                </ol>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-4 pb-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="text-sm text-blue-900 space-y-1">
            <p className="font-medium">파일별 매핑이 필요합니다.</p>
            <p>
              반별 파일마다 헤더 이름이나 컬럼 순서가 달라도 업로드할 수 있으며, 다음 단계에서
              각 파일별로 따로 매핑합니다.
            </p>
          </div>
        </CardContent>
      </Card>

      {subjects.map((subjectName) => {
        const config = getConfigFor(subjectName);
        const checks = privacyChecks[subjectName] || [false, false, false];

        return (
          <Card key={subjectName}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                {subjectName}
                {config.files.length > 0 && (
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div
                className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer ${
                  config.files.length > 0
                    ? "border-green-300 bg-green-50"
                    : "border-gray-300 hover:border-blue-400 hover:bg-blue-50"
                }`}
                onClick={() => fileInputRefs.current[subjectName]?.click()}
              >
                <input
                  ref={(element) => {
                    fileInputRefs.current[subjectName] = element;
                  }}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  multiple
                  className="hidden"
                  onChange={(event) => {
                    const files = event.target.files;
                    if (files && files.length > 0) {
                      void handleFiles(subjectName, files);
                      event.target.value = "";
                    }
                  }}
                />
                {loading === subjectName ? (
                  <p className="text-sm text-gray-500">파싱 중...</p>
                ) : config.files.length > 0 ? (
                  <div>
                    <p className="text-sm text-green-700 font-medium">
                      {config.files.length}개 파일 업로드 완료
                    </p>
                    <p className="text-xs text-green-600 mt-1">
                      클릭하여 파일을 추가하거나 같은 파일을 다시 업로드할 수 있습니다
                    </p>
                  </div>
                ) : (
                  <div>
                    <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">
                      CSV 또는 Excel 파일을 클릭해서 선택
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      반별 파일 여러 개를 한 번에 선택할 수 있습니다
                    </p>
                  </div>
                )}
              </div>

              {config.files.length > 0 && (
                <div className="space-y-3">
                  {config.files.map((file) => {
                    const warning = unmaskedWarnings[file.id];
                    return (
                      <div key={file.id} className="rounded-lg border border-gray-200 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-gray-900">{file.fileName}</p>
                            <p className="text-xs text-gray-500 mt-1">
                              {file.rows.length}행 · {file.headers.length}개 컬럼
                            </p>
                            <p className="text-xs text-gray-400 mt-1">
                              헤더: {file.headers.map((key) => {
                                const label = file.headerLabels?.[key];
                                return label ? `${key}(${label})` : key;
                              }).join(", ")}
                            </p>
                          </div>
                          <button
                            type="button"
                            className="shrink-0 text-gray-400 hover:text-red-500 cursor-pointer"
                            onClick={() => removeFile(subjectName, file.id)}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {warning && warning.length > 0 && (
                          <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg mt-3">
                            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-red-700">
                                마스킹되지 않은 이름이 감지되었습니다
                              </p>
                              <p className="text-xs text-red-600 mt-1">
                                {warning.length}개의 이름이 한글 풀네임으로 보입니다.
                              </p>
                              <div className="flex flex-wrap gap-1 mt-2">
                                {warning.slice(0, 5).map((name) => (
                                  <span
                                    key={name}
                                    className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs"
                                  >
                                    {name}
                                  </span>
                                ))}
                                {warning.length > 5 && (
                                  <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded text-xs">
                                    외 {warning.length - 5}명
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {config.files.length > 0 && (
                <div className="space-y-2 p-3 bg-gray-50 rounded-lg">
                  <p className="text-xs font-medium text-gray-600">✅ 개인정보 보호 확인</p>
                  {[
                    "사본 파일입니다",
                    "이름/학번이 마스킹되었습니다",
                    "원본은 별도 보관 중입니다",
                  ].map((label, index) => (
                    <label
                      key={label}
                      className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checks[index]}
                        onChange={() => togglePrivacyCheck(subjectName, index)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-400"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <div className="flex items-center gap-2 px-1 text-xs text-gray-400">
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span>이 파일은 서버로 전송되지 않습니다. 브라우저에서만 처리됩니다.</span>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex justify-between pt-2">
        <Button variant="outline" onClick={onBack}>
          ← 이전
        </Button>
        <Button onClick={onNext} disabled={!allUploaded}>
          다음 단계 →
        </Button>
      </div>
    </div>
  );
}
