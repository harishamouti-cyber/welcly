/**
 * Shops with more than one branch. A page that lists several ("Soho: 12 Greek Street… Open 8am to
 * 6pm. Islington: 40 Upper Street… Open every day 9am to 5pm.") is read as one block per branch,
 * so a question about one branch is answered from that branch's lines only, never with another
 * branch's hours, and "where are your shops?" lists every branch, not just the first.
 */
import type { SourcePage } from "./types";

export type Branch = { name: string; text: string; page: SourcePage };

/** A street address or postcode: "12 Greek Street", "W1D 4DH", "CA 93023". */
const ADDRESS =
  /\b\d+[a-z]?,?\s+(?:[A-Z][a-z]+\s+){0,3}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Way|Drive|Dr|Blvd|Boulevard|Place|Pl|Square|Sq|Parade|Row|Terrace|Hill|Market|Court|Close|Crescent|Walk|Yard)\b|\b[A-Z]{1,2}\d{1,2}[A-Z]?\s*\d[A-Z]{2}\b|\b[A-Z]{2}\s+\d{5}\b/;
/** "Soho:", "Covent Garden –", "Brighton —" at the start of a sentence. */
const START = /^([A-Z][A-Za-z'&.]*(?:\s+[A-Z][A-Za-z'&.]*){0,3})\s*[:–—]\s+(.+)$/;

/** Every branch on the page, in order; empty unless the page lists at least two. */
export function pageBranches(page: SourcePage): Branch[] {
  const sentences = page.text.replace(/\s+/g, " ").split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
  const out: Branch[] = [];
  for (const raw of sentences) {
    const s = raw.trim();
    const m = s.match(START);
    if (m && ADDRESS.test(m[2])) out.push({ name: m[1].trim(), text: s, page });
    else if (out.length && s) out[out.length - 1].text += ` ${s}`;
  }
  return out.length >= 2 ? out : [];
}

const words = (t: string): string[] => t.toLowerCase().match(/[a-z]{3,}/g) || [];

/**
 * The branches a question names: by branch name ("the Brighton shop"), or failing that by a
 * place in its address ("anything in London?"). Empty when it names none.
 */
export function branchesNamed(question: string, branches: Branch[]): Branch[] {
  const asked = new Set(words(question));
  const byName = branches.filter((b) => words(b.name).some((w) => w.length >= 4 && asked.has(w)));
  if (byName.length) return byName;
  const firstSentence = (b: Branch) => b.text.split(/(?<=[.!?])\s+/)[0];
  const capitalised = (question.match(/\b[A-Z][a-z]{3,}\b/g) || []).map((w) => w.toLowerCase());
  return branches.filter((b) => capitalised.some((w) => words(firstSentence(b)).includes(w)));
}
