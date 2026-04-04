import React, { useEffect, useRef } from "react";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { AlertTriangle, CheckCircle2, Info, PlayCircle, Settings2 } from "lucide-react";
import type { ColumnMapping, SubjectConfig } from "../../types";

interface Props {
  configs: SubjectConfig[];
  onUpdate: (configs: SubjectConfig[]) => void;
  onNext: () => void;
  onBack: () => void;
  onAnalyzeSingle?: (subjectName: string, fileId: string) => void;
}

const SEOIL_PO_CODES = ["PO1", "PO2", "PO3", "PO4", "PO5", "PO6", "PO7"];

/** Display column as "A (원본텍스트)" or just "A" if label is empty/merged */
function formatHeader(
  key: string,
  labels: Record<string, string>
): string {
  const label = labels[key];
  return label ? `${key} (${label})` : key;
}

/** Detect PO from column key + original label text. Matches po1~po7 variants. */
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
  onAnalyzeSingle,
}: Props) {
  const autoDetectedRef = useRef(false);

  // Auto-detect PO mappings from header labels on first render
  useEffect(() => {
    if (autoDetectedRef.current) return;
    autoDetectedRef.current = true;

    let changed = false;
    const updated = configs.map((config) => ({
      ...config,
      files: config.files.map((file) => {
        const newScoreColumns = [...file.mapping.scoreColumns];
        const newPoMappings = { ...file.mapping.poMappings };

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

        if (
          newScoreColumns.length !== file.mapping.scoreColumns.length ||
          Object.keys(newPoMappings).length !==
            Object.keys(file.mapping.poMappings).length
        ) {
          return {
            ...file,
            mapping: {
              ...file.mapping,
              scoreColumns: newScoreColumns,
              poMappings: newPoMappings,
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

  const anyMapped = configs.some((config) =>
    config.files.some((file) => isFileMapped(file.mapping))
  );

  const getUnmappedScoreColumns = (file: SubjectConfig["files"][number]) =>
    file.mapping.scoreColumns.filter(
      (column) => !file.mapping.poMappings[column]
    );

  return (
    <div className="space-y-4">
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-4 pb-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm text-blue-900">
            <p className="font-medium">
              파일별로 필수 입력과 선택 입력을 나눠서 진행하면 됩니다.
            </p>
            <p>
              <strong>필수:</strong> 이름, 학번, 성적 컬럼 선택
            </p>
            <p>
              <strong>선택:</strong> PO 연결
            </p>
            <p>
              교수마다 양식이 달라도 괜찮아요. 파일별로 필요한 컬럼만 지정하면
              공통 구조로 정규화해서 한 과목 결과로 합쳐 분석합니다.
            </p>
            <p className="text-blue-700">
              컬럼은 엑셀 열 문자(A, B, C...)로 표시되며, 괄호 안에 실제 헤더
              텍스트가 함께 표시됩니다. 병합 셀이나 빈 셀은 알파벳만 표시됩니다.
            </p>
          </div>
        </CardContent>
      </Card>

      {configs.map((config) => (
        <Card key={config.name}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-blue-600" />
              {config.name}
            </CardTitle>
            <p className="text-sm text-gray-500">
              업로드된 {config.files.length}개 파일을 각각 매핑한 뒤 최종 분석에서
              병합합니다.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {config.files.map((file, index) => {
              const unmappedScoreColumns = getUnmappedScoreColumns(file);
              const mapped = isFileMapped(file.mapping);
              const labels = file.headerLabels ?? {};
              return (
                <div
                  key={file.id}
                  className={`rounded-xl border p-4 space-y-4 ${
                    mapped
                      ? "border-emerald-300 bg-emerald-50/50"
                      : "border-gray-200 bg-gray-50"
                  }`}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        파일 {index + 1}. {file.fileName}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {file.rows.length}행 · {file.headers.length}개 컬럼
                      </p>
                    </div>
                    <div className="flex gap-2 flex-wrap items-center">
                      {mapped ? (
                        <p className="text-xs text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full w-fit inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> 매핑 완료
                        </p>
                      ) : (
                        <p className="text-xs text-blue-700 bg-blue-100 px-2.5 py-1 rounded-full w-fit">
                          매핑 필요
                        </p>
                      )}
                      {unmappedScoreColumns.length === 0 &&
                      file.mapping.scoreColumns.length > 0 ? (
                        <p className="text-xs text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full w-fit inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> PO 연결 완료
                        </p>
                      ) : file.mapping.scoreColumns.length > 0 ? (
                        <p className="text-xs text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full w-fit inline-flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> PO 미연결{" "}
                          {unmappedScoreColumns.length}개
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* "이 파일만 분석" button - prominent placement */}
                  {mapped && onAnalyzeSingle && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        onAnalyzeSingle(config.name, file.id)
                      }
                      className="w-full sm:w-auto border-blue-400 text-blue-700 bg-blue-50 hover:bg-blue-100 hover:border-blue-500 font-medium inline-flex items-center justify-center gap-1.5"
                    >
                      <PlayCircle className="w-4 h-4" />
                      이 파일만 분석
                    </Button>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        이름 컬럼 *
                      </label>
                      <select
                        value={file.mapping.nameColumn}
                        onChange={(event) =>
                          updateMapping(
                            config.name,
                            file.id,
                            "nameColumn",
                            event.target.value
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

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        학번 컬럼 *
                      </label>
                      <select
                        value={file.mapping.studentIdColumn}
                        onChange={(event) =>
                          updateMapping(
                            config.name,
                            file.id,
                            "studentIdColumn",
                            event.target.value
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
                        const selected =
                          file.mapping.scoreColumns.includes(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              toggleScoreColumn(config.name, file.id, key)
                            }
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
                          2) PO 매핑 (선택)
                        </p>
                        <p className="text-xs text-indigo-700 mt-1">
                          선택한 성적 컬럼을 서일대 간호학과 PO1~PO7에 연결하면
                          PO별 달성도 분석을 함께 볼 수 있어요. 컬럼 이름에 PO가
                          포함되면 자동 인식됩니다.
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
                        {file.mapping.scoreColumns.map((column) => (
                          <div
                            key={`${file.id}-${column}`}
                            className="rounded-lg bg-white border border-indigo-100 p-3 space-y-2"
                          >
                            <label className="block text-xs font-medium text-gray-600">
                              {formatHeader(column, labels)}
                            </label>
                            <select
                              value={file.mapping.poMappings[column] ?? ""}
                              onChange={(event) =>
                                updatePoMapping(
                                  config.name,
                                  file.id,
                                  column,
                                  event.target.value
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
                        ))}
                      </div>
                    </div>
                  )}

                  {!mapped && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                      이름, 학번, 성적 컬럼을 모두 지정해야 이 파일이 분석에
                      포함됩니다.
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
                </div>
              );
            })}
          </CardContent>
        </Card>
      ))}

      <div className="flex justify-between pt-2">
        <Button variant="outline" onClick={onBack}>
          ← 이전
        </Button>
        <Button onClick={onNext} disabled={!anyMapped}>
          매핑된 파일 분석 실행 →
        </Button>
      </div>
    </div>
  );
}
