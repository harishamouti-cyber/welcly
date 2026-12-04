import type { Answer } from "./types";

/** The customer's question from a pasted email: quoted replies and signatures removed, kept short. */
export function emailQuestion(raw: string) {
  const lines: string[] = [];
  for (const line of raw.replace(/\r/g, "").split("\n")) {
    if (/^\s*>/.test(line)) continue;
    if (/^\s*(on .+ wrote:|-{2,}\s*$|sent from my|from:\s|le .+ a écrit)/i.test(line)) break;
    lines.push(line);
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 1500);
}

/** A grounded chat answer laid out as an email reply. Unknown answers produce no draft. */
export function emailDraft(answer: Pick<Answer, "content" | "unknown">, shopName: string) {
  if (answer.unknown) return null;
  return `Hi,\n\nThanks for getting in touch. ${answer.content.trim()}\n\nBest wishes,\n${shopName}`;
}
