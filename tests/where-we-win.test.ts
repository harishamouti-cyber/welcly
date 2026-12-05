import test from "node:test";
import assert from "node:assert/strict";
import { businessType, packQuestions } from "../src/lib/business-types";
import { findConflicts } from "../src/lib/conflicts";
import { diffSnapshots } from "../src/lib/answer-changes";
import { starterQuestions } from "../src/lib/page-kinds";
import type { SourcePage } from "../src/lib/types";

const page = (
  title: string,
  text: string,
  url = `https://x.test/${title.toLowerCase().replace(/\W+/g, "-")}`,
): SourcePage => ({
  id: url,
  shop_id: "s",
  url,
  title,
  text,
  fetched_at: "",
});

test("business type comes from the site's own pages", () => {
  const salon = [
    page(
      "Hair Salon in Leeds",
      "Book an appointment with our stylists. Haircut and colour treatments, manicure and facials.",
    ),
    page("Prices", "Cut and blow-dry £48. Gift vouchers available."),
  ];
  assert.equal(businessType(salon), "salon");
  const clinic = [
    page(
      "Physio Clinic",
      "New patients welcome. Book an appointment. We accept insurance from Bupa.",
    ),
  ];
  assert.equal(businessType(clinic), "clinic");
  const plain = [page("Home", "We sell nice things. Free shipping over £50.")];
  assert.equal(
    businessType(plain),
    "shop",
    "a couple of passing words is not enough",
  );
});

test("pack questions are only offered when the pages cover them", () => {
  const cafe = [
    page(
      "Café",
      "Coffee and brunch menu. Open Monday to Saturday. Dogs welcome on the terrace.",
    ),
  ];
  const qs = packQuestions("cafe", cafe);
  assert.ok(qs.includes("What are your opening hours?"));
  assert.ok(qs.includes("Are dogs welcome?"));
  assert.ok(
    !qs.includes("Do you have gluten-free options?"),
    "gluten is never mentioned",
  );
  const starters = starterQuestions([
    page(
      "Northside Coffee",
      "Our café serves espresso, pastries and brunch. See the menu. Open daily from 8am. Dogs welcome.",
    ),
  ]);
  assert.equal(starters[0], "What are your opening hours?");
  assert.ok(starters.length <= 4);
});

test("two pages stating a different return window are flagged; one page with options is not", () => {
  const conflicts = findConflicts([
    page(
      "Returns",
      "You can return any item within 30 days for a full refund.",
    ),
    page(
      "FAQ",
      "Can I send it back? Returns are accepted within 14 days of delivery.",
    ),
    page("Delivery", "Free delivery on orders over £50. Express is £6."),
  ]);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].topic, "Return window");
  assert.deepEqual(conflicts[0].values.map((v) => v.value).sort(), [
    "14 days",
    "30 days",
  ]);
  assert.equal(
    conflicts[0].values.find((v) => v.value === "14 days")?.page,
    "FAQ",
  );

  // Special cases (sale items, faulty goods) often differ on purpose.
  assert.equal(
    findConflicts([
      page("Returns", "Return within 30 days for a refund."),
      page("Sale", "Sale items can be returned within 14 days."),
    ]).length,
    0,
  );
  // Same value on two pages is agreement.
  assert.equal(
    findConflicts([
      page("Returns", "Returns within 30 days."),
      page("FAQ", "You have 30 days to return it."),
    ]).length,
    0,
  );
});

test("free delivery thresholds that disagree are flagged", () => {
  const c = findConflicts([
    page("Home", "Free UK delivery on orders over £50."),
    page("Delivery", "Enjoy free shipping on orders over £40 to the UK."),
  ]);
  assert.equal(c.length, 1);
  assert.equal(c[0].topic, "Free delivery from");
  assert.deepEqual(c[0].values.map((v) => v.value).sort(), ["£40", "£50"]);
});

test("answer changes show before and after, and ignore tiny punctuation changes", () => {
  const before = [
    {
      q: "How long is delivery?",
      text: "Delivery takes 3 to 5 days.",
      source: "Delivery",
    },
    { q: "Do you ship to Canada?", text: "", source: undefined },
    {
      q: "What is your return policy?",
      text: "Returns within 30 days.",
      source: "Returns",
    },
    { q: "When are you open?", text: "Open 9 to 5.", source: "Contact" },
  ];
  const after = [
    {
      q: "How long is delivery?",
      text: "Delivery takes 5 to 7 days.",
      source: "Delivery",
    },
    {
      q: "Do you ship to Canada?",
      text: "Yes, we ship to Canada.",
      source: "Delivery",
    },
    { q: "What is your return policy?", text: "", source: undefined },
    { q: "When are you open?", text: "Open 9 to 5", source: "Contact" },
  ];
  const changes = diffSnapshots(before, after);
  assert.deepEqual(
    changes.map((c) => [c.q, c.kind]),
    [
      ["How long is delivery?", "changed"],
      ["Do you ship to Canada?", "now-answered"],
      ["What is your return policy?", "no-longer-answered"],
    ],
  );
  assert.equal(changes[0].before, "Delivery takes 3 to 5 days.");
  assert.equal(changes[0].after, "Delivery takes 5 to 7 days.");
});

test('common phrasings are understood: "can be returned within" and "is free on orders over"', () => {
  const c = findConflicts([
    page(
      "Shipping & returns",
      "UK delivery costs £3.95 and is free on orders over £35. Unopened bags can be returned within 30 days of delivery.",
    ),
    page(
      "FAQ",
      "Unopened bags can be returned within 14 days of delivery. Free UK delivery on orders over £40.",
    ),
  ]);
  assert.deepEqual(
    c.map((x) => x.topic),
    ["Return window", "Free delivery from"],
  );
  assert.deepEqual(c[1].values.map((v) => v.value).sort(), ["£35", "£40"]);
});
