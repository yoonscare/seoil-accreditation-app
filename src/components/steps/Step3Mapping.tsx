import React, { useEffect, useRef, useState } from "react";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Info,
  PlayCircle,
  Settings2,
} from "lucide-react";
import type { ColumnMapping, SubjectConfig } from "../../types";

interface Props {
  configs: SubjectConfig[];
  onUpdate: (configs: SubjectConfig[]) => void;
  onNext: () => void;
  onBack: () => void;
  onAnalyzeSingle?: (subjectName: string, fileId: string) => void;
}

const SEOIL_PO_CODES = ["PO1", "PO2", "PO3", "PO4", "PO5", "PO6", "PO7"];

function formatHeader(
  key: string,
  labels: Record<string, string>
): string {
  const label = labels[key];
  return label ? `${key} (${label})` : key;
}

function detectPO(
  key: string,
  labels: Record<string, string>
): string | null {
  const text = `${key} ${labels[key] ?? ""}`;
  const match = text.match(/po\s*([1-7])/i);
  return match ? `PO${match[1]}` : null;
}

function isFileMapped(mapping: ColumnMapping): boolean {
  return (
    Boolean(mapping.nameColumn) &&
    Boolean(mapping.studentIdColumn) &&
    mapping.scoreColumns.length > 0
  );
}

export default function Step3Mapping({
  configs,
  onUpdate,
  onNext,
  onBack,
}: Props) {
  const autoDetectedRef = useRef(false);
  // Track which files applied from first file
  const [appliedFiles, setAppliedFiles] = useState<Set<string>>(new Set());
  // Track which applied files have their detail toggled open
  const [expandedApplied, setExpandedApplied] = useState<Set<string>>(
    new Set()
  );

  useEffect(() => {
    if (autoDetectedRef.current) return;
    autoDetectedRef.current = true;

    let changed = false;
    const updated = configs.map((config) => ({
      ...config,
      files: config.files.map((file) => {
        const newScoreColumns = [...file.mapping.scoreColumns];
        const newPoMappings = { ...file.mapping.poMappings };
        const newMaxScores = { ...file.mapping.maxScores };

        file.headers.forEach((key) => {
          const po = detectPO(key, file.headerLabels);
          if (po && !newPoMappings[key]) {
            if (!newScoreColumns.includes(key)) {
              newScoreColumns.push(key);
            }
            newPoMappings[key] = po;
            changed = true;
          }
        });

        // Apply auto-detected max scores as defaults
        const detected = file.detectedMaxScores ?? {};
        for (const col of newScoreColumns) {
          if (!(col in newMaxScores) && col in detected) {
            newMaxScores[col] = detected[col];
            changed = true;
          }
        }

        if (
          newScoreColumns.length !== file.mapping.scoreColumns.length ||
          Object.keys(newPoMappings).length !==
            Object.keys(file.mapping.poMappings).length ||
          Object.keys(newMaxScores).length !==
            Object.keys(file.mapping.maxScores).length
        ) {
          return {
            ...file,
            mapping: {
              ...file.mapping,
              scoreColumns: newScoreColumns,
              poMappings: newPoMappings,
              maxScores: newMaxScores,
            },
          };
        }
        return file;
      }),
    }));

    if (changed) onUpdate(updated);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const updateMapping = (
    subjectName: string,
    fileId: string,
    field: keyof ColumnMapping,
    value: string | string[]
  ) => {
    onUpdate(
      configs.map((config) =>
        config.name !== subjectName
          ? config
          : {
              ...config,
              files: config.files.map((file) =>
                file.id !== fileId
                  ? file
                  : {
                      ...file,
                      mapping: {
                        ...file.mapping,
                        [field]: value,
                      },
                    }
              ),
            }
      )
    );
  };

  const toggleScoreColumn = (
    subjectName: string,
    fileId: string,
    column: string
  ) => {
    const targetFile = configs
      .find((config) => config.name === subjectName)
      ?.files.find((file) => file.id === fileId);

    if (!targetFile) return;

    const removing = targetFile.mapping.scoreColumns.includes(column);
    const nextScoreColumns = removing
      ? targetFile.mapping.scoreColumns.filter((item) => item !== column)
      : [...targetFile.mapping.scoreColumns, column];

    const nextPoMappings = { ...targetFile.mapping.poMappings };
    if (removing) {
      delete nextPoMappings[column];
    } else {
      const po = detectPO(column, targetFile.headerLabels);
      if (po) {
        nextPoMappings[column] = po;
      }
    }

    onUpdate(
      configs.map((config) =>
        config.name !== subjectName
          ? config
          : {
              ...config,
              files: config.files.map((file) =>
                file.id !== fileId
                  ? file
                  : {
                      ...file,
                      mapping: {
                        ...file.mapping,
                        scoreColumns: nextScoreColumns,
                        poMappings: nextPoMappings,
                      },
                    }
              ),
            }
      )
    );
  };

  const updateMaxScore = (
    subjectName: string,
    fileId: string,
    column: string,
    maxScore: number
  ) => {
    onUpdate(
      configs.map((config) =>
        config.name !== subjectName
          ? config
          : {
              ...config,
              files: config.files.map((file) =>
                file.id !== fileId
                  ? file
                  : {
                      ...file,
                      mapping: {
                        ...file.mapping,
                        maxScores: {
                          ...file.mapping.maxScores,
                          [column]: maxScore,
                        },
                      },
                    }
              ),
            }
      )
    );
  };

  const updatePoMapping = (
    subjectName: string,
    fileId: string,
    column: string,
    poCode: string
  ) => {
    onUpdate(
      configs.map((config) =>
        config.name !== subjectName
          ? config
          : {
              ...config,
              files: config.files.map((file) =>
                file.id !== fileId
                  ? file
                  : {
                      ...file,
                      mapping: {
                        ...file.mapping,
                        poMappings: {
                          ...file.mapping.poMappings,
                          [column]: poCode,
                        },
                      },
                    }
              ),
            }
      )
    );
  };

  /** Copy first file's mapping to all remaining files in the same subject */
  const applyFirstToRest = (subjectName: string) => {
    const config = configs.find((c) => c.name === subjectName);
    if (!config || config.files.length < 2) return;

    const firstMapping = config.files[0].mapping;
    const newApplied = new Set(appliedFiles);

    onUpdate(
      configs.map((c) =>
        c.name !== subjectName
          ? c
          : {
              ...c,
              files: c.files.map((file, idx) => {
                if (idx === 0) return file;
                newApplied.add(file.id);
                return {
                  ...file,
                  mapping: {
                    nameColumn: firstMapping.nameColumn,
                    studentIdColumn: firstMapping.studentIdColumn,
                    scoreColumns: [...firstMapping.scoreColumns],
                    poMappings: { ...firstMapping.poMappings },
                    maxScores: { ...firstMapping.maxScores },
                  },
                };
              }),
            }
      )
    );

    setAppliedFiles(newApplied);
  };

  const toggleExpanded = (fileId: string) => {
    setExpandedApplied((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  };

  const anyMapped = configs.some((config) =>
    config.files.some((file) => isFileMapped(file.mapping))
  );

  const getUnmappedScoreColumns = (file: SubjectConfig["files"][number]) =>
    file.mapping.scoreColumns.filter(
      (column) => !file.mapping.poMappings[column]
    );

  /** Render the full mapping UI for a file */
  const renderMappingUI = (
    config: SubjectConfig,
    file: SubjectConfig["files"][number]
  ) => {
    const unmappedScoreColumns = getUnmappedScoreColumns(file);
    const labels = file.headerLabels ?? {};

    return (
      <>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              이름 컬럼 *
            </label>
            <select
              value={file.mapping.nameColumn}
              onChange={(e) =>
                updateMapping(config.name, file.id, "nameColumn", e.target.value)
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white"
            >
              <option value="">— 선택해주세요 —</option>
              {file.headers.map((key) => (
                <option key={key} value={key}>
                  {formatHeader(key, labels)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              학번 컬럼 *
            </label>
            <select
              value={file.mapping.studentIdColumn}
              onChange={(e) =>
                updateMapping(
                  config.name,
                  file.id,
                  "studentIdColumn",
                  e.target.value
                )
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white"
            >
              <option value="">— 선택해주세요 —</option>
              {file.headers.map((key) => (
                <option key={key} value={key}>
                  {formatHeader(key, labels)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            1) 성적 컬럼 선택 (복수 가능) *
          </label>
          <div className="flex flex-wrap gap-2">
            {file.headers.map((key) => {
              const selected = file.mapping.scoreColumns.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleScoreColumn(config.name, file.id, key)}
                  className={`px-3 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
                    selected
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-gray-700 border-gray-300 hover:border-emerald-400"
                  }`}
                >
                  {formatHeader(key, labels)}
                </button>
              );
            })}
          </div>
        </div>

        {file.mapping.scoreColumns.length > 0 && (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-4 space-y-3">
            <div>
              <p className="text-sm font-medium text-indigo-900">
                2) 만점 설정 &amp; PO 매핑 (선택)
              </p>
              <p className="text-xs text-indigo-700 mt-1">
                각 성적 컬럼의 만점을 입력하세요 (기본값: 100).
                만점 기준으로 상(85% 이상) / 중(60% 이상) / 하(60% 미만)를 판정합니다.
                PO1~PO7에 연결하면 PO별 달성도 분석도 함께 볼 수 있어요.
              </p>
            </div>
            {unmappedScoreColumns.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                아직 PO에 연결하지 않은 성적 컬럼:{" "}
                {unmappedScoreColumns
                  .map((c) => formatHeader(c, labels))
                  .join(", ")}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {file.mapping.scoreColumns.map((column) => {
                const currentMax = file.mapping.maxScores?.[column] ?? file.detectedMaxScores?.[column] ?? 100;
                return (
                  <div
                    key={`${file.id}-${column}`}
                    className="rounded-lg bg-white border border-indigo-100 p-3 space-y-2"
                  >
                    <label className="block text-xs font-medium text-gray-600">
                      {formatHeader(column, labels)}
                    </label>
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <select
                          value={file.mapping.poMappings[column] ?? ""}
                          onChange={(e) =>
                            updatePoMapping(
                              config.name,
                              file.id,
                              column,
                              e.target.value
                            )
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white"
                        >
                          <option value="">— PO 연결 안함 —</option>
                          {SEOIL_PO_CODES.map((poCode) => (
                            <option key={poCode} value={poCode}>
                              {poCode}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="w-24">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-gray-500 whitespace-nowrap">만점</span>
                          <input
                            type="number"
                            min={1}
                            value={currentMax}
                            onChange={(e) =>
                              updateMaxScore(
                                config.name,
                                file.id,
                                column,
                                Math.max(1, Number(e.target.value) || 100)
                              )
                            }
                            className="w-full px-2 py-2 border border-gray-300 rounded-md text-sm bg-white text-center"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!isFileMapped(file.mapping) && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
            이름, 학번, 성적 컬럼을 모두 지정해야 이 파일이 분석에 포함됩니다.
          </div>
        )}

        <div className="overflow-x-auto">
          <p className="text-xs text-gray-500 mb-2">
            파일 미리보기 (상위 3행)
          </p>
          <table className="min-w-full text-xs border border-gray-200 bg-white">
            <thead>
              <tr className="bg-gray-50">
                {file.headers.map((key) => {
                  const highlighted =
                    file.mapping.nameColumn === key ||
                    file.mapping.studentIdColumn === key ||
                    file.mapping.scoreColumns.includes(key);
                  return (
                    <th
                      key={key}
                      className={`px-2 py-1 border-b text-left whitespace-nowrap ${
                        highlighted ? "bg-blue-50 text-blue-700" : ""
                      }`}
                    >
                      {formatHeader(key, labels)}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {file.previewRows.map((row, rowIndex) => (
                <tr key={`${file.id}-${rowIndex}`}>
                  {file.headers.map((key) => (
                    <td
                      key={key}
                      className="px-2 py-1 border-b whitespace-nowrap"
                    >
                      {String(row[key] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  };

  return (
    <div className="space-y-4">
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-4 pb-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm text-blue-900">
            <p className="font-medium">
              매핑 방법: 이름 열, 학번 열을 선택하고, 각 PO 점수가 들어있는 열을 선택하세요.
            </p>
            <p>
              po2, po5 등으로 이름 붙인 열은 자동으로 인식됩니다.
              수식으로 합산된 열(예: =J4+O4+P4+T4)도 결과값으로 읽힙니다.
            </p>
            <p>
              <strong>필수:</strong> 이름, 학번, 성적 컬럼 선택 &nbsp;|&nbsp;
              <strong>선택:</strong> PO 연결
            </p>
            <p>
              첫 번째 파일만 매핑하면 나머지 파일에 자동으로 적용됩니다.
              교수마다 양식이 달라도 괜찮아요.
            </p>
            <p className="text-blue-700">
              컬럼은 엑셀 열 문자(A, B, C...)로 표시되며, 괄호 안에 실제 헤더
              텍스트가 함께 표시됩니다.
            </p>
          </div>
        </CardContent>
      </Card>

      {configs.map((config) => {
        const firstFile = config.files[0];
        const restFiles = config.files.slice(1);
        const firstMapped = firstFile ? isFileMapped(firstFile.mapping) : false;
        const hasRest = restFiles.length > 0;
        const allRestApplied =
          hasRest && restFiles.every((f) => appliedFiles.has(f.id));

        return (
          <Card key={config.name}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-blue-600" />
                {config.name}
              </CardTitle>
              <p className="text-sm text-gray-500">
                업로드된 {config.files.length}개 파일
                {hasRest
                  ? " — 첫 번째 파일 매핑 후 나머지에 일괄 적용"
                  : ""}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* ── First file: full mapping UI ── */}
              {firstFile && (
                <div
                  className={`rounded-xl border p-4 space-y-4 ${
                    firstMapped
                      ? "border-emerald-300 bg-emerald-50/50"
                      : "border-gray-200 bg-gray-50"
                  }`}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        파일 1. {firstFile.fileName}
                        <span className="ml-2 text-xs font-normal text-blue-600">
                          (기준 파일)
                        </span>
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {firstFile.rows.length}행 · {firstFile.headers.length}개
                        컬럼
                      </p>
                    </div>
                    <div className="flex gap-2 flex-wrap items-center">
                      {firstMapped ? (
                        <p className="text-xs text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> 매핑 완료
                        </p>
                      ) : (
                        <p className="text-xs text-blue-700 bg-blue-100 px-2.5 py-1 rounded-full">
                          매핑 필요
                        </p>
                      )}
                    </div>
                  </div>

                  {renderMappingUI(config, firstFile)}
                </div>
              )}

              {/* ── "Apply to rest" button ── */}
              {firstMapped && hasRest && !allRestApplied && (
                <Button
                  onClick={() => applyFirstToRest(config.name)}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 text-base inline-flex items-center justify-center gap-2"
                >
                  <Copy className="w-5 h-5" />
                  나머지 {restFiles.length}개 파일에도 동일 구조 적용
                </Button>
              )}

              {/* ── Rest files: collapsed with badge ── */}
              {restFiles.map((file, idx) => {
                const isApplied = appliedFiles.has(file.id);
                const isExpanded = expandedApplied.has(file.id);
                const mapped = isFileMapped(file.mapping);

                return (
                  <div
                    key={file.id}
                    className={`rounded-xl border p-4 ${
                      isApplied || mapped
                        ? "border-emerald-300 bg-emerald-50/50"
                        : "border-gray-200 bg-gray-50"
                    }`}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2">
                        {/* Toggle button for applied files */}
                        {isApplied && (
                          <button
                            type="button"
                            onClick={() => toggleExpanded(file.id)}
                            className="text-gray-400 hover:text-gray-600"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            파일 {idx + 2}. {file.fileName}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            {file.rows.length}행 · {file.headers.length}개 컬럼
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2 flex-wrap items-center">
                        {isApplied ? (
                          <p className="text-xs text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> 매핑 완료
                            (첫 번째 파일과 동일 구조)
                          </p>
                        ) : mapped ? (
                          <p className="text-xs text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> 매핑 완료
                          </p>
                        ) : (
                          <p className="text-xs text-gray-500 bg-gray-100 px-2.5 py-1 rounded-full">
                            첫 번째 파일 매핑 후 일괄 적용 대기
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Expanded: show full mapping UI for individual editing */}
                    {isExpanded && (
                      <div className="mt-4 space-y-4">
                        {renderMappingUI(config, file)}
                      </div>
                    )}

                    {/* Not applied yet and not first file: show nothing (waiting) */}
                    {!isApplied && !mapped && (
                      <p className="text-xs text-gray-400 mt-2">
                        위에서 &quot;동일 구조 적용&quot; 버튼을 누르면 자동으로
                        매핑됩니다.
                      </p>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        );
      })}

      {/* ── Bottom: single large analyze button ── */}
      <div className="flex flex-col gap-3 pt-2">
        <Button
          onClick={onNext}
          disabled={!anyMapped}
          size="lg"
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-4 text-lg inline-flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <PlayCircle className="w-6 h-6" />
          전체 분석 시작
        </Button>
        <Button variant="outline" onClick={onBack} className="w-fit">
          ← 이전
        </Button>
      </div>
    </div>
  );
}
