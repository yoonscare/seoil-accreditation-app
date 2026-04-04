import type {
  AnalysisResult,
  ColumnMapping,
  NormalizedRow,
  StudentRow,
  UploadedFileConfig,
} from "../types";

const DEFAULT_MAX_SCORE = 100;
const ACHIEVEMENT_THRESHOLD = 80;

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const numericValue = Number(value);
  return Number.isNaN(numericValue) ? null : numericValue;
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function median(values: number[]): number {
  const sortedValues = [...values].sort((left, right) => left - right);
  const midpoint = Math.floor(sortedValues.length / 2);
  return sortedValues.length % 2 !== 0
    ? sortedValues[midpoint]
    : (sortedValues[midpoint - 1] + sortedValues[midpoint]) / 2;
}

function std(values: number[], mean: number): number {
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function scoreLabel(score: number, maxScore = DEFAULT_MAX_SCORE): string {
  if (score >= maxScore * 0.85) return "상";
  if (score >= maxScore * 0.60) return "중";
  return "하";
}

function buildStat(column: string, values: number[], maxScore = DEFAULT_MAX_SCORE) {
  if (values.length === 0) {
    return {
      column,
      maxScore,
      mean: 0,
      median: 0,
      std: 0,
      min: 0,
      max: 0,
      passRate: 0,
      highRate: 0,
      midRate: 0,
      lowRate: 0,
      achievementRate: 0,
      achievementMet: false,
    };
  }

  const highThreshold = maxScore * 0.85;
  const midThreshold = maxScore * 0.60;

  const meanValue = values.reduce((sum, value) => sum + value, 0) / values.length;
  const highRate = round((values.filter((value) => value >= highThreshold).length / values.length) * 100);
  const midRate = round(
    (values.filter((value) => value >= midThreshold && value < highThreshold).length /
      values.length) *
      100
  );
  const lowRate = round((values.filter((value) => value < midThreshold).length / values.length) * 100);
  const achievementRate = round(
    (values.filter((value) => value >= midThreshold).length / values.length) * 100
  );

  return {
    column,
    maxScore,
    mean: round(meanValue),
    median: round(median(values)),
    std: round(std(values, meanValue)),
    min: Math.min(...values),
    max: Math.max(...values),
    passRate: achievementRate,
    highRate,
    midRate,
    lowRate,
    achievementRate,
    achievementMet: achievementRate >= ACHIEVEMENT_THRESHOLD,
  };
}

export function createEmptyMapping(): ColumnMapping {
  return {
    nameColumn: "",
    studentIdColumn: "",
    scoreColumns: [],
    poMappings: {},
    maxScores: {},
  };
}

export function normalizeMappedFile(file: UploadedFileConfig): NormalizedRow[] {
  return file.rows.map((row) => {
    const scores = Object.fromEntries(
      file.mapping.scoreColumns.map((column) => [column, toNumber(row[column])])
    );

    return {
      subjectName: file.subjectName,
      fileId: file.id,
      fileName: file.fileName,
      name: toText(row[file.mapping.nameColumn]),
      studentId: toText(row[file.mapping.studentIdColumn]),
      classSection: file.fileName.replace(/\.(csv|xlsx|xls)$/i, ""),
      scores,
      poMappings: file.mapping.poMappings,
      raw: row,
    };
  });
}

export function mergeNormalizedRows(files: UploadedFileConfig[]): {
  rows: NormalizedRow[];
  scoreColumns: string[];
  maxScores: Record<string, number>;
} {
  const rows = files.flatMap((file) => normalizeMappedFile(file));
  const scoreColumns = Array.from(
    new Set(files.flatMap((file) => file.mapping.scoreColumns))
  );
  const maxScores: Record<string, number> = {};
  // First, seed with auto-detected max scores from CSV headers
  files.forEach((file) => {
    Object.entries(file.detectedMaxScores ?? {}).forEach(([col, score]) => {
      if (!(col in maxScores)) maxScores[col] = score;
    });
  });
  // Then, override with user-specified max scores (higher priority)
  files.forEach((file) => {
    Object.entries(file.mapping.maxScores ?? {}).forEach(([col, score]) => {
      maxScores[col] = score;
    });
  });

  return { rows, scoreColumns, maxScores };
}

export function analyzeSubject(
  subjectName: string,
  rows: NormalizedRow[],
  scoreColumns: string[],
  maxScores: Record<string, number> = {}
): AnalysisResult {
  const stats = scoreColumns.map((column) => {
    const values = rows
      .map((row) => row.scores[column])
      .filter((value): value is number => value !== null && value !== undefined);
    let maxScore = maxScores[column] ?? DEFAULT_MAX_SCORE;
    if (maxScore === DEFAULT_MAX_SCORE && values.length > 0) {
      const dataMax = Math.max(...values);
      if (dataMax > 0) maxScore = dataMax;
    }
    return buildStat(column, values, maxScore);
  });

  const primaryColumn = scoreColumns[0];
  const primaryValues = primaryColumn
    ? rows
        .map((row) => row.scores[primaryColumn])
        .filter((value): value is number => value !== null && value !== undefined)
    : [];

  const ranges = [
    { range: "0-9", min: 0, max: 9 },
    { range: "10-19", min: 10, max: 19 },
    { range: "20-29", min: 20, max: 29 },
    { range: "30-39", min: 30, max: 39 },
    { range: "40-49", min: 40, max: 49 },
    { range: "50-59", min: 50, max: 59 },
    { range: "60-69", min: 60, max: 69 },
    { range: "70-79", min: 70, max: 79 },
    { range: "80-89", min: 80, max: 89 },
    { range: "90-100", min: 90, max: 100 },
  ];

  const distribution = ranges.map((range) => ({
    range: range.range,
    count: primaryValues.filter((value) => value >= range.min && value <= range.max).length,
  }));

  const primaryMaxScore = maxScores[primaryColumn] ?? DEFAULT_MAX_SCORE;
  const primaryMidThreshold = primaryMaxScore * 0.60;

  const underperformingStudents = primaryColumn
    ? rows
        .flatMap((row) => {
          const score = row.scores[primaryColumn];
          if (score === null || score === undefined || score >= primaryMidThreshold) return [];
          return [
            {
              name: row.name || "(이름 없음)",
              studentId: row.studentId || "",
              classSection: row.classSection || "미지정",
              score,
              scoreLabel: scoreLabel(score, primaryMaxScore),
              fileName: row.fileName,
            },
          ];
        })
        .sort((left, right) => left.score - right.score)
    : [];

  const sectionMap = new Map<string, number[]>();
  if (primaryColumn) {
    rows.forEach((row) => {
      const score = row.scores[primaryColumn];
      if (score === null || score === undefined) return;
      const key = row.classSection || "미지정";
      const existing = sectionMap.get(key) ?? [];
      existing.push(score);
      sectionMap.set(key, existing);
    });
  }

  const sectionSummaries = Array.from(sectionMap.entries()).map(([section, values]) => ({
    section,
    studentCount: values.length,
    mean: round(values.reduce((sum, value) => sum + value, 0) / values.length),
    achievementRate: round(
      (values.filter((value) => value >= primaryMidThreshold).length / values.length) * 100
    ),
    below60Count: values.filter((value) => value < primaryMidThreshold).length,
  }));

  const poSourceMap = new Map<string, string[]>();
  rows.forEach((row) => {
    Object.entries(row.poMappings).forEach(([column, poCode]) => {
      if (!poCode) return;
      const existing = poSourceMap.get(poCode) ?? [];
      if (!existing.includes(column)) existing.push(column);
      poSourceMap.set(poCode, existing);
    });
  });

  const poSummaries = Array.from(poSourceMap.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([poCode, linkedColumns]) => {
      const values = rows
        .map((row) => {
          const scores = linkedColumns
            .map((column) => row.scores[column])
            .filter((value): value is number => value !== null && value !== undefined);
          if (scores.length === 0) return null;
          return scores.reduce((sum, value) => sum + value, 0) / scores.length;
        })
        .filter((value): value is number => value !== null);

      const resolvedMaxScores = linkedColumns.map((col) => {
        let ms = maxScores[col] ?? DEFAULT_MAX_SCORE;
        if (ms === DEFAULT_MAX_SCORE) {
          const colValues = rows
            .map((row) => row.scores[col])
            .filter((v): v is number => v !== null && v !== undefined);
          if (colValues.length > 0) {
            const dataMax = Math.max(...colValues);
            if (dataMax > 0) ms = dataMax;
          }
        }
        return ms;
      });
      const poMaxScore =
        resolvedMaxScores.reduce((sum, ms) => sum + ms, 0) / resolvedMaxScores.length;
      const stat = buildStat(poCode, values, poMaxScore);
      return {
        poCode,
        linkedColumns,
        maxScore: round(poMaxScore),
        studentCount: values.length,
        mean: stat.mean,
        highRate: stat.highRate,
        midRate: stat.midRate,
        lowRate: stat.lowRate,
        achievementRate: stat.achievementRate,
        achievementMet: stat.achievementMet,
      };
    });

  const primaryStat = stats[0];
  const weakestSection = [...sectionSummaries].sort(
    (left, right) => left.achievementRate - right.achievementRate
  )[0];

  const midThresholdLabel = round(primaryMidThreshold);
  const reportDraft = primaryStat
    ? [
        `1. 성적분석 결과`,
        `${subjectName} 교과목의 ${primaryColumn} 기준(만점 ${primaryMaxScore}점) 성적을 분석한 결과, 총 ${rows.length}명의 학생이 참여하였다. 전체 평균은 ${primaryStat.mean}점, 중앙값은 ${primaryStat.median}점, 표준편차는 ${primaryStat.std}로 확인되었다.`,
        `성취수준 분포는 상(${round(primaryMaxScore * 0.85)}점 이상) ${primaryStat.highRate}%, 중(${midThresholdLabel}점 이상) ${primaryStat.midRate}%, 하(${midThresholdLabel}점 미만) ${primaryStat.lowRate}%였으며, 중 이상 비율(달성률)은 ${primaryStat.achievementRate}%로 ${primaryStat.achievementMet ? "교과목 달성 기준(80%)을 충족하였다" : "교과목 달성 기준(80%)에 미달하였다"}.`,
        "",
        `2. 미달성자 현황 및 지도 계획`,
        underperformingStudents.length > 0
          ? `${midThresholdLabel}점 미만의 미달성 학생은 총 ${underperformingStudents.length}명으로 확인되었다. 해당 학생에 대해서는 성취수준 미달 영역을 중심으로 개별 상담, 보충학습 자료 제공, 재지도 및 학습 점검을 실시할 필요가 있다.`
          : `${midThresholdLabel}점 미만의 미달성 학생은 확인되지 않았으며, 전체 학생이 최소 성취수준 이상을 달성한 것으로 나타났다.`,
        weakestSection
          ? `분반별 분석에서는 ${weakestSection.section} 분반의 달성률이 ${weakestSection.achievementRate}%로 가장 낮게 확인되어, 해당 분반을 우선적인 개선 및 지원 대상으로 검토할 수 있다.`
          : `분반 정보가 충분하지 않아 분반별 차이는 별도로 분석하지 않았다.`,
        ...(poSummaries.length > 0
          ? [
              "",
              `3. 프로그램학습성과(PO) 달성도`,
              ...poSummaries.map(
                (po) =>
                  `${po.poCode}: 평균 ${po.mean}점, 상 ${po.highRate}% / 중 ${po.midRate}% / 하 ${po.lowRate}%, 달성률 ${po.achievementRate}% → ${po.achievementMet ? "충족" : "미달"}`
              ),
              ...poSummaries
                .filter((po) => !po.achievementMet)
                .map(
                  (po) =>
                    `→ ${po.poCode}는 달성 기준에 미달하였으므로 관련 학습활동 및 평가 방법의 보완이 필요하다.`
                ),
            ]
          : []),
        "",
        `${poSummaries.length > 0 ? "4" : "3"}. 강의개선 방향`,
        primaryStat.achievementMet
          ? `전반적인 달성률은 기준을 충족하였으나, 하 수준 학생군에 대한 조기 발견과 피드백 체계를 강화하여 학습격차를 줄일 필요가 있다. 차년도에는 취약영역 중심 보충자료 제공, 형성평가 강화, 학습 중간점검 체계 보완을 통해 학습성과 달성도를 보다 안정적으로 유지하고자 한다.`
          : `달성률이 기준에 미달한 만큼, 차년도에는 취약영역 중심 수업 재구성, 평가 전 보충학습 제공, 형성평가 및 피드백 강화, 미달성 학생 대상 조기 개입 전략을 통해 학습성과 달성도를 높일 필요가 있다.`,
      ].join("\n")
    : "";

  const sectionNames = Array.from(
    new Set(rows.map((r) => r.classSection || "미지정"))
  );

  return {
    subjectName,
    totalStudents: rows.length,
    scoreColumns,
    stats,
    distribution,
    underperformingStudents,
    sectionSummaries,
    poSummaries,
    reportDraft,
    sectionNames,
  };
}

export function detectUnmaskedNames(data: StudentRow[], nameColumn: string): string[] {
  const koreanFullNameRegex = /^[가-힣]{2,}$/;
  return data
    .map((row) => String(row[nameColumn] ?? ""))
    .filter((name) => koreanFullNameRegex.test(name) && !name.includes("*"));
}
