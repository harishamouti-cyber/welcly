import test from "node:test";
import assert from "node:assert/strict";
import { shopOrigins } from "../src/lib/security";

test("the widget runs on the shop's www. and bare domain alike", () => {
  assert.deepEqual([...shopOrigins({ site_url: "https://www.northbank.example/", allowed_domains: [] })].sort(), [
    "https://northbank.example",
    "https://www.northbank.example",
  ]);
  assert.ok(shopOrigins({ site_url: "https://northbank.example", allowed_domains: [] }).has("https://www.northbank.example"));
  // Local addresses get no twin.
  assert.deepEqual([...shopOrigins({ site_url: "http://localhost:3109/demo-shop", allowed_domains: [] })], ["http://localhost:3109"]);
});
