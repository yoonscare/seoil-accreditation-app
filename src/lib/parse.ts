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

  // Auto-detect max scores from the row just above the header row
  // That row typically contains max score numbers (e.g. 64, 8, 8)
  const detectedMaxScores: Record<string, number> = {};
  if (headerRowIndex >= 1) {
    const scoreRow = rawRows[headerRowIndex - 1] as unknown[];
    // Also check rows above for category names containing PO identifiers
    const categoryRows = rawRows.slice(0, headerRowIndex - 1);

    for (let i = 0; i < totalColumns; i++) {
      const letter = columnIndexToLetter(i + 1);
      const scoreVal = Number(scoreRow[i]);

      // Check if this column has a PO-like label in any of the category rows above
      // or in the header row itself
      let hasPo = false;
      const headerText = String(headerRow[i] ?? "").toLowerCase();
      if (/po\s*[1-7]/i.test(headerText)) {
        hasPo = true;
      }
      for (const catRow of categoryRows) {
        const catCell = String((catRow as unknown[])[i] ?? "").toLowerCase();
        if (/po\s*[1-7]/i.test(catCell)) {
          hasPo = true;
          break;
        }
      }

      // If this column is PO-related and the score row has a valid number
      if (hasPo && !Number.isNaN(scoreVal) && scoreVal > 0) {
        detectedMaxScores[letter] = scoreVal;
      }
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
      return firstCell !== "" && !Number.isNaN(Number(firstCell)) && !/합계|소계|총/.test(firstCell);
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
