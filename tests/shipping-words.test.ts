import { test } from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

test("'internationally', 'abroad', 'overseas' and 'worldwide' match a page about international shipping", async () => {
  const { tokens } = await import("../src/lib/answers");
  const intl = tokens("international")[0];
  for (const q of ["Do you ship internationally?", "Can I order from abroad?", "Do you ship overseas?", "We ship worldwide."])
    assert.ok(tokens(q).includes(intl), q);
});

test("a shipping question about a place the pages never name still finds nothing (no made-up yes)", async () => {
  const { retrieve } = await import("../src/lib/answers");
  const pages = [
    { id: "p1", shop_id: "s", url: "https://shop.example/shipping", title: "Shipping", fetched_at: "", text: "We ship across the United Kingdom. UK delivery costs £3.95 and is free over £35." },
  ];
  assert.equal(retrieve("Do you ship to Australia?", pages as never).length, 0);
  assert.ok(retrieve("Do you ship to the UK?", pages as never).length > 0);
});
