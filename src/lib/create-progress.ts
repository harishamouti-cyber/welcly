/**
 * Live progress while a new chatbot reads a website.
 *
 * The create route streams these as one JSON object per line when the client sends
 * `Accept: application/x-ndjson`. Everything here is a real event from the crawl: nothing is
 * guessed or shown before it happens. Shared by the route (server) and the wait screen (client).
 */
export type CrawlProgress =
  | { kind: "page"; title: string }
  | { kind: "products"; count: number }
  | { kind: "looking" }
  | { kind: "links"; count: number; paths: string[] };

export type CreateEvent =
  | CrawlProgress
  | { kind: "saving" }
  | { kind: "done"; result: Record<string, unknown> }
  | { kind: "error"; error: string; status: number };

export const NDJSON = "application/x-ndjson";

/** What the stream has told us so far. */
export type LiveProgress = {
  streaming: boolean;
  last: CreateEvent["kind"] | "start";
  lastAt: number;
  pages: string[];
  products: number;
  links: number;
  paths: string[];
};

export const EMPTY_PROGRESS: LiveProgress = {
  streaming: false,
  last: "start",
  lastAt: 0,
  pages: [],
  products: 0,
  links: 0,
  paths: [],
};

/** Folds one streamed event into the progress state. */
export function applyEvent(
  state: LiveProgress,
  event: CreateEvent,
  now: number,
): LiveProgress {
  const next: LiveProgress = {
    ...state,
    streaming: true,
    last: event.kind,
    lastAt: now,
  };
  if (event.kind === "page" && !state.pages.includes(event.title))
    next.pages = [...state.pages, event.title];
  if (event.kind === "products") next.products = event.count;
  if (event.kind === "links") {
    next.links = event.count;
    next.paths = event.paths;
  }
  return next;
}


/** Which of the three visible steps an event belongs to. */
export function stageOf(kind: CreateEvent["kind"] | "start"): 0 | 1 | 2 | 3 {
  switch (kind) {
    case "start":
    case "page":
      return 0;
    case "products":
    case "looking":
    case "links":
      return 1;
    case "saving":
      return 2;
    case "done":
      return 3;
    default:
      return 0;
  }
}

/** Where the progress line sits after an event. Only moves forward. */
export function progressOf(kind: CreateEvent["kind"] | "start"): number {
  switch (kind) {
    case "start":
      return 0.06;
    case "page":
      return 0.28;
    case "products":
      return 0.42;
    case "looking":
      return 0.5;
    case "links":
      return 0.74;
    case "saving":
      return 0.86;
    case "done":
      return 1;
    default:
      return 0;
  }
}

/** A short path for display: "/pages/shipping-policy" stays, query strings and hosts go. */
export function displayPath(url: string): string {
  try {
    const path = decodeURIComponent(new URL(url).pathname).replace(/\/+$/, "");
    return path || "/";
  } catch {
    return "";
  }
}

/** Splits a streamed chunk into complete lines; returns the parsed events and the leftover. */
export function readLines(buffer: string): {
  events: CreateEvent[];
  rest: string;
} {
  const parts = buffer.split("\n");
  const rest = parts.pop() ?? "";
  const events: CreateEvent[] = [];
  for (const line of parts) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed.kind === "string")
        events.push(parsed as CreateEvent);
    } catch {
      /* a malformed line is skipped, never fatal */
    }
  }
  return { events, rest };
}
