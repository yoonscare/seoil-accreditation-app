import Papa from "papaparse";
import * as XLSX from "xlsx";
import type { StudentRow } from "../types";

export interface ParsedFileData {
  headers: string[];
  rows: StudentRow[];
  previewRows: StudentRow[];
}

export function parseFile(file: File): Promise<ParsedFileData> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "csv") return parseCsv(file);
  if (ext === "xlsx" || ext === "xls") return parseExcel(file);
  return Promise.reject(
    new Error("지원하지 않는 파일 형식입니다. CSV 또는 Excel 파일을 업로드하세요.")
  );
}

function normalizeHeaders(headers: string[]): string[] {
  return headers.map((header) => String(header ?? "").trim());
}

function normalizeRows(rows: StudentRow[], headers: string[]): StudentRow[] {
  return rows.map((row) => {
    const normalizedEntries = headers.map((header) => [header, row[header]] as const);
    return Object.fromEntries(normalizedEntries);
  });
}

function buildParsedFileData(headers: string[], rows: StudentRow[]): ParsedFileData {
  const normalizedHeaders = normalizeHeaders(headers).filter(Boolean);
  const normalizedRows = normalizeRows(rows, normalizedHeaders);

  return {
    headers: normalizedHeaders,
    rows: normalizedRows,
    previewRows: normalizedRows.slice(0, 3),
  };
}

function parseCsv(file: File): Promise<ParsedFileData> {
  return new Promise((resolve, reject) => {
    Papa.parse<StudentRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete(results) {
        resolve(
          buildParsedFileData(results.meta.fields ?? [], results.data ?? [])
        );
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
        const workbook = XLSX.read(event.target?.result, { type: "array" });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        // Use header:1 to get raw arrays, preserving actual cell text as headers
        const rawRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
          header: 1,
          defval: "",
        });

        if (rawRows.length === 0) {
          resolve({ headers: [], rows: [], previewRows: [] });
          return;
        }

        const headers = (rawRows[0] as unknown[])
          .map((v) => String(v ?? "").trim())
          .filter(Boolean);
        const dataRows = rawRows.slice(1).map((raw) => {
          const cells = raw as unknown[];
          const obj: StudentRow = {};
          headers.forEach((header, i) => {
            obj[header] = (cells[i] as string | number | boolean | null | undefined) ?? "";
          });
          return obj;
        });

        resolve(buildParsedFileData(headers, dataRows));
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}
