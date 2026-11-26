import test from "node:test";
import assert from "node:assert/strict";
import { htmlHasWidget, setupSteps } from "../src/lib/setup";
import { demoPages, demoShop } from "../src/lib/demo";

test("install check finds this chatbot's script, in either attribute order", () => {
  assert.ok(htmlHasWidget(`<script src="https://welcly.app/embed.js" data-chatbot="north-1" defer></script>`, "north-1"));
  assert.ok(htmlHasWidget(`<script defer data-chatbot='north-1' src="/embed.js"></script>`, "north-1"));
});

test("install check ignores another chatbot and unrelated scripts", () => {
  assert.ok(!htmlHasWidget(`<script src="https://welcly.app/embed.js" data-chatbot="other"></script>`, "north-1"));
  assert.ok(!htmlHasWidget(`<script data-chatbot="north-1" src="/analytics.js"></script>`, "north-1"));
  assert.ok(!htmlHasWidget(`<p>data-chatbot="north-1" embed.js</p>`, "north-1"));
});

test("setup steps tick off from real state, and the draft step asks to save", () => {
  const fresh = setupSteps({ ...demoShop, owner_id: null, setup: {} }, demoPages, []);
  assert.deepEqual(fresh.map((s) => s.done), [true, false, false, false, false]);
  const live = setupSteps(
    { ...demoShop, owner_id: "u1", setup: { customized_at: "x", widget_seen_at: "y", widget_seen_host: "shop.test" } },
    demoPages,
    [{ last_status: "pass" }, { last_status: "pass" }] as never,
  );
  assert.ok(live.every((s) => s.done));
  assert.match(live[3].detail, /Live on shop\.test/);
});

test("a failing answer test keeps the 'check the answers' step open", () => {
  const steps = setupSteps(demoShop, demoPages, [{ last_status: "pass" }, { last_status: "fail" }] as never);
  assert.equal(steps[1].done, false);
  assert.match(steps[1].detail, /1 of 2/);
});
