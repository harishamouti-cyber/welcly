import assert from "node:assert/strict";
import { test } from "node:test";
process.env.WELCLY_LOCAL_MODE = "true";

const sizePage = { id: "sz", shop_id: "x", url: "https://shop.example/size-guide", title: "Size guide", text: "Size chart (cm): Size S: Chest 91-96; Waist 76-81\nSize chart (cm): Size M: Chest 96-101; Waist 81-86\nSize chart (cm): Size L: Chest 101-106; Waist 86-91", fetched_at: "" };
const shipPage = { id: "sh", shop_id: "x", url: "https://shop.example/shipping", title: "Shipping", text: "UK delivery costs £3.95. Delivery to Canada costs £12 and usually takes 7 to 10 working days.", fetched_at: "" };

test("size finder: measurements in cm or inches against the chart, honest when off the chart", async () => {
  const { findSize, measurements } = await import("../src/lib/fit-and-delivery");
  assert.deepEqual(measurements("chest 98cm, waist 33 inches"), { chest: 98, waist: 83.8 });
  assert.equal(findSize("My chest is 98cm and waist 84cm", [sizePage])?.size, "M");
  assert.equal(findSize("39 inch chest", [sizePage])?.size, "M");
  assert.equal(findSize("chest 120 cm", [sizePage])?.size, null);
  assert.equal(findSize("what size am I?", [sizePage]), null, "no measurements: the normal answer path");
});

test("delivery dates: working days from today, only for the place the page names", async () => {
  const { deliveryWindow, addDays } = await import("../src/lib/fit-and-delivery");
  const fri = new Date("2026-12-04T10:00:00Z");
  assert.equal(addDays(fri, 1, true).toISOString().slice(0, 10), "2026-12-07", "Friday + 1 working day = Monday");
  const w = deliveryWindow("When would it arrive in Canada?", [shipPage], fri);
  assert.equal(w?.from, "Tuesday 15 December");
  assert.equal(w?.to, "Friday 18 December");
  assert.equal(deliveryWindow("When would it arrive in the UK?", [shipPage], fri), null, "no UK time on the page: no date");
  assert.equal(deliveryWindow("Do you ship to Canada?", [shipPage], fri), null, "not a when question");
});
