import test from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_PROGRESS,
  applyEvent,
  displayPath,
  progressOf,
  readLines,
  stageOf,
  type CreateEvent,
} from "../src/lib/create-progress";

test("readLines keeps a partial line for the next chunk and skips bad lines", () => {
  const first = readLines('{"kind":"page","title":"Home"}\n{"kind":"prod');
  assert.deepEqual(first.events, [{ kind: "page", title: "Home" }]);
  assert.equal(first.rest, '{"kind":"prod');
  const second = readLines(`${first.rest}ucts","count":4}\nnot json\n\n{"x":1}\n`);
  assert.deepEqual(second.events, [{ kind: "products", count: 4 }]);
  assert.equal(second.rest, "");
});

test("progress only moves forward through the event order", () => {
  const order: Array<CreateEvent["kind"] | "start"> = [
    "start",
    "page",
    "products",
    "looking",
    "links",
    "saving",
    "done",
  ];
  const values = order.map(progressOf);
  for (let i = 1; i < values.length; i++) assert.ok(values[i] > values[i - 1]);
  assert.equal(progressOf("done"), 1);
  const stages = order.map(stageOf);
  for (let i = 1; i < stages.length; i++) assert.ok(stages[i] >= stages[i - 1]);
});

test("applyEvent records real pages, products and links without duplicates", () => {
  let state = applyEvent(EMPTY_PROGRESS, { kind: "page", title: "Home" }, 1);
  state = applyEvent(state, { kind: "page", title: "Home" }, 2);
  state = applyEvent(state, { kind: "products", count: 12 }, 3);
  state = applyEvent(state, { kind: "links", count: 20, paths: ["/faq", "/returns"] }, 4);
  assert.equal(state.streaming, true);
  assert.deepEqual(state.pages, ["Home"]);
  assert.equal(state.products, 12);
  assert.equal(state.links, 20);
  assert.deepEqual(state.paths, ["/faq", "/returns"]);
  assert.equal(state.last, "links");
  assert.equal(state.lastAt, 4);
  assert.equal(EMPTY_PROGRESS.pages.length, 0, "the starting state is never mutated");
});

test("displayPath shows a short readable path", () => {
  assert.equal(displayPath("https://shop.com/pages/shipping-policy/?ref=x"), "/pages/shipping-policy");
  assert.equal(displayPath("https://shop.com/"), "/");
  assert.equal(displayPath("https://shop.com/p%C3%A1gina"), "/página");
  assert.equal(displayPath("not a url"), "");
});
