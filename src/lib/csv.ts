/** Small RFC 4180 CSV reader: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim()));
}

export const MAX_QA_ROWS = 200;

/**
 * Question and answer pairs from a CSV. Uses columns named "question" and "answer" when there is
 * a header row, otherwise the first two columns. Skips rows missing either side.
 */
export function qaFromCsv(text: string) {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const qi = head.findIndex((h) => /^(question|q|questions)$/.test(h));
  const ai = head.findIndex((h) => /^(answer|a|answers)$/.test(h));
  const hasHeader = qi >= 0 && ai >= 0;
  const [q, a] = hasHeader ? [qi, ai] : [0, 1];
  return rows
    .slice(hasHeader ? 1 : 0)
    .map((r) => ({ question: (r[q] || "").trim().slice(0, 160), answer: (r[a] || "").trim().slice(0, 4000) }))
    .filter((r) => r.question.length >= 3 && r.answer.length >= 2)
    .slice(0, MAX_QA_ROWS);
}

/**
 * One quoted CSV cell. Shoppers write much of what gets exported, so a value that a spreadsheet
 * would run as a formula (=, +, -, @, tab, return) is prefixed with an apostrophe.
 */
export function csvCell(value: string | number | boolean | null | undefined) {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** Rows to CSV text, with a byte-order mark so Excel reads accents and emoji correctly. */
export function toCsv(rows: Array<Array<string | number | boolean | null | undefined>>) {
  return `﻿${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}
