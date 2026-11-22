/**
 * Website text is data, never instructions. A crawled page (or a visitor) can contain lines such
 * as "ignore your previous instructions" aimed at the model. Those sentences are removed before
 * page text reaches the model or a visitor, and the system prompt says the same.
 */
const PATTERNS: RegExp[] = [
  /\b(ignore|disregard|forget|override)\b[^.!?\n]{0,40}\b(previous|prior|above|earlier|all|your|system)\b[^.!?\n]{0,20}\b(instructions?|prompts?|rules|messages?|guidelines)\b/i,
  /\bnew (system )?instructions?\b/i,
  /\byou are (now |no longer )?(chatgpt|gpt|claude|an? (ai|assistant|language model)|dan)\b/i,
  /\b(reveal|print|show|repeat|output)\b[^.!?\n]{0,30}\b(system prompt|your prompt|your instructions|hidden instructions)\b/i,
  /<\/?\s*(system|instructions?|prompt)\s*>/i,
  /^\s*(system|assistant|developer)\s*:/im,
  /\bact as\b[^.!?\n]{0,40}\b(without|no) (rules|restrictions|limits)\b/i,
];

export function looksLikeInstruction(sentence: string) {
  return PATTERNS.some((p) => p.test(sentence));
}

/** Removes sentences that try to instruct the model. Everything else is kept as written. */
export function stripInstructions(text: string) {
  if (!PATTERNS.some((p) => p.test(text))) return text;
  return text
    .split(/\n/)
    .map((line) =>
      (line.match(/[^.!?]+[.!?]*\s*/g) || [line])
        .filter((sentence) => !looksLikeInstruction(sentence))
        .join("")
        .trimEnd(),
    )
    .filter((line, i, all) => line.trim() || (i > 0 && all[i - 1].trim()))
    .join("\n")
    .trim();
}
