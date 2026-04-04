import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { StudentRow } from "../types";

export interface ParsedFileData {
  headers: string[];
  /** Maps column key (A, B, C...) to the original first-row text */
  headerLabels: Record<string, string>;
  rows: StudentRow[];
  previewRows: StudentRow[];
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
          resolve({ headers: [], headerLabels: {}, rows: [], previewRows: [] });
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
          resolve({ headers: [], headerLabels: {}, rows: [], previewRows: [] });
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
  const firstRow = rawRows[0] as unknown[];
  const totalColumns = firstRow.length;

  // Build headers as Excel column letters (A, B, C...) and label map
  const headers: string[] = [];
  const headerLabels: Record<string, string> = {};

  for (let i = 0; i < totalColumns; i++) {
    const letter = columnIndexToLetter(i + 1);
    const originalText = String(firstRow[i] ?? "").trim();
    headers.push(letter);
    headerLabels[letter] = originalText;
  }

  // Build data rows keyed by column letter
  const dataRows = rawRows.slice(1).map((raw) => {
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
  };
}
