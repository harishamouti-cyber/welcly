import assert from "node:assert/strict";
import { test } from "node:test";
import { groupQuestions } from "../src/lib/group-questions";
import { shopIsClosed } from "../src/lib/hours";
import { messageCapForPlan } from "../src/lib/store";

test("similar missed questions group together", () => {
  const groups = groupQuestions([
    {
      id: "1",
      content: "Do you ship to Canada?",
      created_at: "2026-11-01T00:00:00.000Z",
    },
    {
      id: "2",
      content: "Do you ship to Canada please?",
      created_at: "2026-11-02T00:00:00.000Z",
    },
    {
      id: "3",
      content: "What mugs do you sell?",
      created_at: "2026-11-03T00:00:00.000Z",
    },
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].count, 2);
  assert.match(groups[0].question, /Canada/);
});

test("closed hours only when a window is set", () => {
  const sunday = new Date("2026-11-15T18:00:00.000Z");
  assert.equal(
    shopIsClosed(
      { hours_open: "09:00", hours_close: "17:00", hours_tz: "America/Toronto" },
      sunday,
    ),
    true,
  );
  assert.equal(
    shopIsClosed(
      { hours_open: null, hours_close: null, hours_tz: null },
      sunday,
    ),
    false,
  );
});

test("draft and pro message caps differ", () => {
  assert.equal(messageCapForPlan("draft"), 200);
  assert.equal(messageCapForPlan("pro"), 1000);
  assert.equal(messageCapForPlan(null), 200);
});

test("a booking slot cannot be taken by another shop", async () => {
  process.env.WELCLY_LOCAL_MODE = "true";
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  const { addService, addSlot, createBooking, listOpenSlots } = await import(
    "../src/lib/booking"
  );
  const shopA = "11111111-1111-4111-8111-111111111111";
  const shopB = "22222222-2222-4222-8222-222222222222";
  const service = await addService({
    shopId: shopA,
    name: "Fitting",
    durationMin: 30,
  });
  const slot = await addSlot({
    shopId: shopA,
    serviceId: service.id,
    startsAt: new Date(Date.now() + 86400000).toISOString(),
  });
  await assert.rejects(() =>
    addSlot({
      shopId: shopB,
      serviceId: service.id,
      startsAt: new Date(Date.now() + 2 * 86400000).toISOString(),
    }),
  );
  const booking = await createBooking({
    shopId: shopA,
    slotId: slot.id,
    email: "guest@example.com",
  });
  assert.equal(booking.shop_id, shopA);
  await assert.rejects(() =>
    createBooking({
      shopId: shopB,
      slotId: slot.id,
      email: "other@example.com",
    }),
  );
  const open = await listOpenSlots(shopA);
  assert.equal(
    open.some((item) => item.id === slot.id),
    false,
  );
});
