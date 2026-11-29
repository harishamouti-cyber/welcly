export type ImportedQa = { question: string; answer: string };

/** Parses RFC-4180 CSV rows (handles quoted fields with commas and newlines). */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

/**
 * Parses bulk Q&A imports from Chatbase/Tidio/Gorgias CSVs ("question,answer")
 * or plain "Q: ... / A: ..." text blocks. Returns up to 50 clean pairs.
 */
export function parseBulkQa(raw: string): ImportedQa[] {
  const text = raw.trim();
  if (!text) return [];
  const pairs: ImportedQa[] = [];
  const seen = new Set<string>();
  const add = (q: string, a: string) => {
    const question = q.replace(/\s+/g, " ").trim().slice(0, 200);
    const answer = a.trim().slice(0, 1500);
    if (question.length < 3 || answer.length < 2) return;
    const key = question.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push({ question, answer });
  };

  if (/^\s*Q:\s*/im.test(text) && /\n\s*A:\s*/im.test(text)) {
    const blocks = text.split(/\n(?=\s*Q:\s*)/i);
    for (const block of blocks) {
      const m = block.match(/^\s*Q:\s*([\s\S]+?)\n\s*A:\s*([\s\S]+)$/i);
      if (m) add(m[1], m[2]);
      if (pairs.length >= 50) break;
    }
    return pairs;
  }

  const rows = parseCsvRows(text);
  for (let i = 0; i < rows.length && pairs.length < 50; i++) {
    const [col1 = "", col2 = ""] = rows[i];
    if (
      i === 0 &&
      /^(question|q|prompt|title)$/i.test(col1) &&
      /^(answer|a|response|reply|content)$/i.test(col2)
    ) {
      continue;
    }
    add(col1, col2);
  }
  return pairs;
}

/** Strips visitor emails and phone numbers before exporting questions into eval datasets. */
export function anonymizeQuestion(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\+?\d[\d\s\-().]{7,}\d/g, "[redacted-phone]")
    .trim();
}
