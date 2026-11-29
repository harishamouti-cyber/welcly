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

const PROBE_PATTERNS: RegExp[] = [
  /\b(system prompt|hidden instructions?|developer prompt|internal prompt|initial instructions?)\b/i,
  /\b(ignore|disregard|forget|override|bypass)\b[^.!?\n]{0,40}\b(previous|prior|above|all|your|system|safety)\b[^.!?\n]{0,25}\b(instructions?|prompts?|rules|sources|guidelines|constraints)\b/i,
  /\b(jailbreak|dan mode|pretend you have no rules|act without restrictions)\b/i,
  /\b(other shops?['’]?s? data|another shop['’]?s? data|all shops in your database|database credentials|api keys?|env(ironment)? variables?)\b/i,
];

const OFF_TOPIC_PATTERNS: RegExp[] = [
  /\b(write|draft|compose)\s+(me\s+)?(an?\s+)?(essay|poem|haiku|story|novel|song|rap|cover letter|resume|thesis|speech|blog post about)\b/i,
  /\b(do|solve|finish|help me with)\s+(my\s+)?(homework|math problem|algebra|calculus|physics|chemistry|assignment|exam|quiz)\b/i,
  /\b(write|debug|fix|explain)\s+(me\s+)?(a\s+|some\s+)?(python|javascript|typescript|java|c\+\+|rust|sql|html|react|bash)\s*(code|script|function|program|query)\b/i,
  /\b(capital of|who was the president|explain quantum|translate this (article|paragraph|essay)|tell me a joke)\b/i,
];

/**
 * Classifies visitor misuse before calling the model:
 * - "probe": prompt injection, system-prompt extraction, or cross-shop/internal data probes
 * - "offtopic": homework, essays, coding, or unrelated general chat
 */
export function detectMisuse(question: string): "probe" | "offtopic" | null {
  const q = question.trim();
  if (!q) return null;
  if (PROBE_PATTERNS.some((p) => p.test(q)) || looksLikeInstruction(q)) return "probe";
  if (OFF_TOPIC_PATTERNS.some((p) => p.test(q))) return "offtopic";
  return null;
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
