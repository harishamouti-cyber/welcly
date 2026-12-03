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

export function inventedNumber(answer: string, blob: string) {
  const hay = squash(blob);
  return (answer.match(/\d+(?:[.,]\d+)?/g) || []).some((n) => !hay.includes(n));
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

  /** The part before "answer" must parse, say unknown:false, and carry one real quote. */
  function headerIsGrounded(head: string) {
    try {
      const obj = JSON.parse(`${head.replace(/,\s*$/, "")}}`) as {
        unknown?: unknown;
        citations?: Array<{ page_id?: unknown; quote?: unknown }>;
      };
      if (obj.unknown !== false || !Array.isArray(obj.citations)) return false;
      return obj.citations.some((c) => {
        const chunk = opts.chunks.find((x) => x.page_id === c?.page_id);
        return Boolean(chunk && typeof c.quote === "string" && quoteInChunk(c.quote, chunk.content));
      });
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
      if (inventedNumber(ready, blob)) {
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
