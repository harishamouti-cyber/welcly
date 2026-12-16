/**
 * Live answers: the model writes JSON in the order {"unknown","citations","answer"}, so by the
 * time the answer text starts, its citations are complete. Words go to the visitor only after
 * those citations are checked word for word against the page passages, and streaming stops the
 * moment a number appears that is not on the pages. Anything that fails a check is held back;
 * the final, fully verified answer then replaces what was shown.
 */

export function squash(text: string) {
  return text.replace(/\s+/g, " ").trim();
}

export function quoteInChunk(quote: string, content: string) {
  const q = squash(quote);
  return q.length >= 12 && squash(content).includes(q);
}

/** A "no" in the answer: "No, we don't…", "We're closed on Sundays", "It isn't pet-safe". */
const DENIES = /\b(?:no|not|never|none|nothing|unable|cannot|closed)\b|\b\w+n['’]t\b/i;
/** The page itself says no, limits it, or says it costs nothing: "only", "except", "closed Mondays", "free". */
const PAGE_DENIES = /\b(?:no|not|never|none|nothing|unable|cannot|closed|only|except|excluding|excludes|unavailable|without|free|sorry)\b|n['’]t\b/i;

/**
 * True when the answer says no but the passages it cites never do. A page that lists Monday to
 * Saturday doesn't say "closed on Sunday"; one that lists ingredients doesn't say "no nuts".
 * That "no" is a guess, and a wrong "no" loses a sale as surely as a wrong "yes".
 */
export function unsupportedDenial(answer: string, cited: string[]) {
  // "I can't see that here" is honesty, not a "no" about the shop.
  const said = answer.replace(/\b(?:I|we)(?:['’]m| am)? (?:can['’]t|cannot|don['’]t|do not|not) (?:see|find|tell|know|sure|confirm|spot)\b|\bnot sure\b|\bno problem\b|\bno worries\b/gi, " ");
  if (!DENIES.test(said) || !cited.length) return false;
  return !cited.some((c) => PAGE_DENIES.test(c));
}

/**
 * True when the answer has a number that is not on the pages. The same number written the way
 * another language writes it still counts as on the pages: "4pm" may be "16 Uhr" or "16:00",
 * and "3.40" may be "3,40".
 */
export function inventedNumber(answer: string, blob: string) {
  const hay = squash(blob);
  // Whole numbers only: "3" is not on a page just because "£3.40" is. Thousands separators and
  // decimal commas are read the same way on both sides ("1,200" = "1200", "3,40" = "3.40").
  const norm = (n: string) => {
    const t = n.replace(/(\d)[,.](?=\d{3}(?!\d))/g, "$1");
    return t.replace(",", ".");
  };
  const NUM = /\d+(?:[.,]\d+)*/g;
  const onPage = new Set<string>();
  for (const n of hay.match(NUM) || []) {
    const v = norm(n);
    onPage.add(v);
    const whole = v.match(/^(\d+)\.0+$/); // "£12.00" also allows "£12"
    if (whole) onPage.add(whole[1]);
  }
  // The same time written another way: "4pm" may be "16 Uhr", "16:00" or "16.00".
  const times = new Set<string>();
  for (const m of hay.matchAll(/\b(\d{1,2})(?:[:.](\d{2}))?\s?(am|pm|a\.m\.|p\.m\.)/gi)) {
    const h = Number(m[1]);
    const pm = /^p/i.test(m[3]);
    times.add(String(pm && h < 12 ? h + 12 : !pm && h === 12 ? 0 : h));
    times.add(String(h));
    if (h < 10) times.add(`0${h}`);
    times.add(m[2] || "00");
  }
  // 24-hour times already on the page ("16:00") count as well.
  for (const m of hay.matchAll(/\b(\d{1,2}):(\d{2})\b/g)) {
    times.add(String(Number(m[1])));
    times.add(m[2]);
  }
  return (answer.match(NUM) || []).some((raw) => {
    const n = norm(raw);
    if (onPage.has(n) || onPage.has(n.replace(/\.0+$/, ""))) return false;
    if (times.has(n)) return false;
    const clock = n.match(/^(\d{1,2})\.(\d{2})$/) || raw.match(/^(\d{1,2})[,.:](\d{2})$/);
    return !(clock && times.has(String(Number(clock[1]))) && times.has(clock[2]));
  });
}

type Chunk = { page_id: string; content: string };

/** Reads the growing JSON string value that starts at `from`. Returns the decoded text so far. */
function readString(raw: string, from: number): { text: string; closed: boolean } {
  let i = from;
  let safeEnd = from;
  let closed = false;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === "\\") {
      // An escape needs its full length before it can be decoded.
      const need = raw[i + 1] === "u" ? 6 : 2;
      if (i + need > raw.length) break;
      i += need;
      safeEnd = i;
      continue;
    }
    if (ch === '"') {
      closed = true;
      break;
    }
    i += 1;
    safeEnd = i;
  }
  try {
    return { text: JSON.parse(`"${raw.slice(from, safeEnd)}"`) as string, closed };
  } catch {
    return { text: "", closed: false };
  }
}

export function createAnswerStreamer(opts: {
  chunks: Chunk[];
  onDelta: (text: string) => void;
}) {
  const blob = opts.chunks.map((c) => c.content).join("\n");
  let raw = "";
  let emitted = "";
  let start = -1;
  let stopped = false;
  let cited: string[] = [];

  /** The part before "answer" must parse, say unknown:false, and carry one real quote. */
  function headerIsGrounded(head: string) {
    try {
      const obj = JSON.parse(`${head.replace(/,\s*$/, "")}}`) as {
        unknown?: unknown;
        citations?: Array<{ page_id?: unknown; quote?: unknown }>;
      };
      if (obj.unknown !== false || !Array.isArray(obj.citations)) return false;
      cited = obj.citations.flatMap((c) => {
        const chunk = opts.chunks.find((x) => x.page_id === c?.page_id);
        return chunk && typeof c.quote === "string" && quoteInChunk(c.quote, chunk.content) ? [chunk.content] : [];
      });
      return cited.length > 0;
    } catch {
      return false;
    }
  }

  return {
    push(delta: string) {
      if (stopped || !delta) return;
      raw += delta;
      if (start < 0) {
        const m = /"answer"\s*:\s*"/.exec(raw);
        if (!m) return;
        const head = raw.slice(0, m.index).replace(/^[\s`]*(?:json)?\s*/i, "");
        if (!headerIsGrounded(head)) {
          stopped = true;
          return;
        }
        start = m.index + m[0].length;
      }
      const { text, closed } = readString(raw, start);
      // Hold back a half-written word so a number is never shown before it is complete.
      const ready = closed ? text : text.slice(0, Math.max(0, text.search(/\s\S*$/) + 1));
      if (ready.length <= emitted.length) return;
      if (inventedNumber(ready, blob) || unsupportedDenial(ready, cited)) {
        stopped = true;
        return;
      }
      opts.onDelta(ready.slice(emitted.length));
      emitted = ready;
    },
    /** A provider failed mid-answer and another starts over: stop, the final answer replaces it. */
    reset() {
      stopped = true;
    },
    get streamed() {
      return emitted.length > 0;
    },
  };
}
