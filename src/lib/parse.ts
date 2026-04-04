import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { StudentRow } from "../types";

export interface ParsedFileData {
  headers: string[];
  /** Maps column key (A, B, C...) to the original first-row text */
  headerLabels: Record<string, string>;
  rows: StudentRow[];
  previewRows: StudentRow[];
  /** Auto-detected max scores from multi-row headers (e.g. po2=64, po5=8) */
  detectedMaxScores: Record<string, number>;
}

/** Convert 1-based column index to Excel-style letter: 1→A, 26→Z, 27→AA */
export function columnIndexToLetter(index: number): string {
  let result = "";
  let n = index;
  while (n > 0) {
    n--;
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26);
  }
  return result;
}

export function parseFile(file: File): Promise<ParsedFileData> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "csv") return parseCsv(file);
  if (ext === "xlsx" || ext === "xls") return parseExcel(file);
  return Promise.reject(
    new Error("지원하지 않는 파일 형식입니다. CSV 또는 Excel 파일을 업로드하세요.")
  );
}

function parseCsv(file: File): Promise<ParsedFileData> {
  return new Promise((resolve, reject) => {
    Papa.parse<unknown[]>(file, {
      header: false,
      skipEmptyLines: true,
      complete(results) {
        const rawRows = results.data ?? [];
        if (rawRows.length === 0) {
          resolve({ headers: [], headerLabels: {}, rows: [], previewRows: [], detectedMaxScores: {} });
          return;
        }
        resolve(buildFromRawRows(rawRows));
      },
      error(err) {
        reject(err);
      },
    });
  });
}

function parseExcel(file: File): Promise<ParsedFileData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const workbook = XLSX.read(event.target?.result, {
          type: "array",
          cellFormula: false,
          cellNF: false,
          raw: false,
        });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
          header: 1,
          raw: false,
          defval: "0",
        });

        if (rawRows.length === 0) {
          resolve({ headers: [], headerLabels: {}, rows: [], previewRows: [], detectedMaxScores: {} });
          return;
        }

        resolve(buildFromRawRows(rawRows));
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

function buildFromRawRows(rawRows: unknown[][]): ParsedFileData {
  // Find header row: the row containing '순번'
  let headerRowIndex = -1;
  for (let r = 0; r < Math.min(rawRows.length, 10); r++) {
    const row = rawRows[r] as unknown[];
    if (row.some((cell) => String(cell ?? "").trim() === "순번")) {
      headerRowIndex = r;
      break;
    }
  }

  // If no '순번' found, fall back to first row as header
  if (headerRowIndex === -1) {
    headerRowIndex = 0;
  }

  const headerRow = rawRows[headerRowIndex] as unknown[];
  const totalColumns = Math.max(
    ...rawRows.slice(0, headerRowIndex + 1).map((r) => (r as unknown[]).length),
    headerRow.length
  );

  // Build headers as Excel column letters and label map from the detected header row
  const headers: string[] = [];
  const headerLabels: Record<string, string> = {};

  for (let i = 0; i < totalColumns; i++) {
    const letter = columnIndexToLetter(i + 1);
    const originalText = String(headerRow[i] ?? "").trim();
    headers.push(letter);
    headerLabels[letter] = originalText;
  }

  // Auto-detect max scores: scan ALL rows above header row for PO labels and max scores
  const detectedMaxScores: Record<string, number> = {};
  if (headerRowIndex >= 1) {
    const allAboveRows = rawRows.slice(0, headerRowIndex) as unknown[][];

    for (let i = 0; i < totalColumns; i++) {
      const letter = columnIndexToLetter(i + 1);

      // Check if ANY row above has a PO label in this column
      let hasPo = false;
      for (const row of allAboveRows) {
        const cellText = String(row[i] ?? "").trim();
        if (/po\s*[1-7]/i.test(cellText)) {
          hasPo = true;
          break;
        }
      }
      // Also check the header row itself
      const headerText = String(headerRow[i] ?? "").trim();
      if (/po\s*[1-7]/i.test(headerText)) hasPo = true;

      if (!hasPo) continue;

      // Find the largest number in above rows for this column — that's the max score
      let maxVal = 0;
      for (const row of allAboveRows) {
        const v = Number(String(row[i] ?? "").trim());
        if (!Number.isNaN(v) && v > maxVal) maxVal = v;
      }
      if (maxVal > 0) detectedMaxScores[letter] = maxVal;
    }
  }

  // Data rows start after the header row
  const rawDataRows = rawRows.slice(headerRowIndex + 1);

  // Filter: only rows where the first column (순번) is a number
  const firstColIndex = 0;
  const dataRows = rawDataRows
    .filter((raw) => {
      const cells = raw as unknown[];
      const firstCell = String(cells[firstColIndex] ?? "").trim();
      // 빈 행, 합계/소계 행만 제외. 순번이 숫자면 무조건 포함.
      if (firstCell === "") return false;
      if (/합계|소계|총계/.test(firstCell)) return false;
      // 순번이 숫자면 포함 (점수가 0이어도 수강생)
      return !Number.isNaN(Number(firstCell));
    })
    .map((raw) => {
      const cells = raw as unknown[];
      const obj: StudentRow = {};
      headers.forEach((letter, i) => {
        obj[letter] = (cells[i] as string | number | boolean | null | undefined) ?? "";
      });
      return obj;
    });

  return {
    headers,
    headerLabels,
    rows: dataRows,
    previewRows: dataRows.slice(0, 3),
    detectedMaxScores,
  };
}
