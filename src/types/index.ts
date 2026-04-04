export type CellValue = string | number | boolean | null | undefined;

export type StudentRow = Record<string, CellValue>;

export interface ColumnMapping {
  nameColumn: string;
  studentIdColumn: string;
  scoreColumns: string[];
  poMappings: Record<string, string>;
  maxScores: Record<string, number>;
}

export interface UploadedFileConfig {
  id: string;
  subjectName: string;
  file: File;
  fileName: string;
  headers: string[];
  /** Maps column key (A, B, C...) to the original first-row text */
  headerLabels: Record<string, string>;
  rows: StudentRow[];
  previewRows: StudentRow[];
  mapping: ColumnMapping;
  /** Auto-detected max scores from multi-row CSV headers */
  detectedMaxScores: Record<string, number>;
}

export interface SubjectConfig {
  name: string;
  files: UploadedFileConfig[];
}

export interface NormalizedRow {
  subjectName: string;
  fileId: string;
  fileName: string;
  name: string;
  studentId: string;
  classSection?: string;
  scores: Record<string, number | null>;
  poMappings: Record<string, string>;
  raw: StudentRow;
}

export interface AnalysisStat {
  column: string;
  maxScore: number;
  mean: number;
  median: number;
  std: number;
  min: number;
  max: number;
  passRate: number;
  highRate: number;
  midRate: number;
  lowRate: number;
  achievementRate: number;
  achievementMet: boolean;
}

export interface UnderperformingStudent {
  name: string;
  studentId: string;
  classSection: string;
  score: number;
  scoreLabel: string;
  fileName: string;
}

export interface SectionSummary {
  section: string;
  studentCount: number;
  mean: number;
  achievementRate: number;
  below60Count: number;
}

export interface POSummary {
  poCode: string;
  linkedColumns: string[];
  maxScore: number;
  studentCount: number;
  mean: number;
  highRate: number;
  midRate: number;
  lowRate: number;
  achievementRate: number;
  achievementMet: boolean;
}

export interface AnalysisResult {
  subjectName: string;
  totalStudents: number;
  scoreColumns: string[];
  stats: AnalysisStat[];
  distribution: { range: string; count: number }[];
  underperformingStudents: UnderperformingStudent[];
  sectionSummaries: SectionSummary[];
  poSummaries: POSummary[];
  reportDraft: string;
  /** Unique file names (sans extension) used as section identifiers */
  sectionNames: string[];
}

export type Step = 1 | 2 | 3 | 4;
