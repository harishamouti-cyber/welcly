import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

type Shop = import("../src/lib/types").Shop;

const root = path.join(import.meta.dirname, "..");
const migration = readFileSync(
  path.join(root, "supabase/migrations/011_chatbot_builder_pivot.sql"),
  "utf8",
);

function chatbot(partial: Partial<Shop> = {}): Shop {
  const id = randomUUID();
  return {
    id,
    slug: `bot-${id.slice(0, 8)}`,
    name: "Test Shop",
    site_url: "https://shop.example",
    greeting: "Hello",
    unknown_reply: "I don't know that from the site.",
    brand_color: "#3C5946",
    visits_enabled: true,
    notify_email: null,
    owner_id: null,
    claim_hash: null,
    created_at: new Date().toISOString(),
    message_count: 0,
    message_period: new Date().toISOString().slice(0, 7),
    plan: "draft",
    plan_status: "inactive",
    ...partial,
  };
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

// Plan limits ---------------------------------------------------------------

test("draft allows 1 chatbot and 200 messages, pro allows 3 and 1,000", async () => {
  const { PLAN_LIMITS, chatbotLimit, messageLimit } = await import("../src/lib/plans");
  assert.deepEqual(
    { draft: PLAN_LIMITS.draft.chatbots, pro: PLAN_LIMITS.pro.chatbots },
    { draft: 1, pro: 3 },
  );
  assert.equal(chatbotLimit("draft"), 1);
  assert.equal(chatbotLimit("pro"), 3);
  assert.equal(messageLimit("draft"), 200);
  assert.equal(messageLimit("pro"), 1000);
});

test("account plan is pro only while one chatbot has an active pro plan", async () => {
  const { accountPlan, effectivePlan } = await import("../src/lib/plans");
  assert.equal(accountPlan([]), "draft");
  assert.equal(accountPlan([{ plan: "draft", plan_status: "inactive" }]), "draft");
  assert.equal(accountPlan([{ plan: "pro", plan_status: "canceled" }]), "draft");
  assert.equal(
    accountPlan([
      { plan: "draft", plan_status: "inactive" },
      { plan: "pro", plan_status: "active" },
    ]),
    "pro",
  );
  assert.equal(effectivePlan("pro", null), "pro");
  assert.equal(effectivePlan("pro", "past_due"), "draft");
});

test("canCreateChatbot stops a draft account at 1 and a pro account at 3", async () => {
  const { canCreateChatbot, chatbotLimitMessage } = await import("../src/lib/plans");
  const draft = { plan: "draft" as const, plan_status: "inactive" };
  const pro = { plan: "pro" as const, plan_status: "active" };
  assert.equal(canCreateChatbot([]).ok, true);
  assert.equal(canCreateChatbot([draft]).ok, false);
  assert.equal(canCreateChatbot([draft]).limit, 1);
  assert.equal(canCreateChatbot([pro]).ok, true);
  assert.equal(canCreateChatbot([pro, pro]).ok, true);
  const full = canCreateChatbot([pro, pro, pro]);
  assert.equal(full.ok, false);
  assert.equal(full.limit, 3);
  assert.match(chatbotLimitMessage("draft"), /Upgrade to Pro for up to 3/);
  assert.match(chatbotLimitMessage("pro"), /3 chatbots/);
});

test("createChatbot refuses to go over the owner's limit", async () => {
  const { createChatbot, listChatbots, ChatbotLimitError } = await import("../src/lib/store");
  const owner = randomUUID();
  await createChatbot(chatbot({ owner_id: owner }), [], 1);
  await assert.rejects(
    createChatbot(chatbot({ owner_id: owner }), [], 1),
    ChatbotLimitError,
  );
  assert.equal((await listChatbots(owner)).length, 1);

  // Pro: up to three, the fourth is refused.
  const proOwner = randomUUID();
  for (let i = 0; i < 3; i++)
    await createChatbot(chatbot({ owner_id: proOwner, plan: "pro", plan_status: "active" }), [], 3);
  await assert.rejects(
    createChatbot(chatbot({ owner_id: proOwner, plan: "pro", plan_status: "active" }), [], 3),
    ChatbotLimitError,
  );
  assert.equal((await listChatbots(proOwner)).length, 3);
});

test("unclaimed drafts are not blocked by an owner limit", async () => {
  const { createChatbot, getShop } = await import("../src/lib/store");
  const a = chatbot();
  const b = chatbot();
  await createChatbot(a, [], 1);
  await createChatbot(b, [], 1);
  assert.ok(await getShop(a.slug));
  assert.ok(await getShop(b.slug));
});

test("an owner's chatbots share one monthly message pool", async () => {
  const { createChatbot, consumeMessage, messagesUsed } = await import("../src/lib/store");
  const owner = randomUUID();
  const first = chatbot({ owner_id: owner });
  const second = chatbot({ owner_id: owner });
  await createChatbot(first, []);
  await createChatbot(second, []);
  for (let i = 0; i < 150; i++) assert.equal(await consumeMessage(first), true);
  for (let i = 0; i < 50; i++) assert.equal(await consumeMessage(second), true);
  // 200 used across both chatbots: the Draft pool is empty for each.
  assert.equal(await consumeMessage(first), false);
  assert.equal(await consumeMessage(second), false);
  assert.equal(await messagesUsed(first), 200);
});

test("a pro account gets 1,000 shared messages", async () => {
  const { createChatbot, consumeMessage } = await import("../src/lib/store");
  const owner = randomUUID();
  const bot = chatbot({ owner_id: owner, plan: "pro", plan_status: "active" });
  await createChatbot(bot, []);
  let allowed = true;
  for (let i = 0; i < 1000; i++) allowed = await consumeMessage(bot);
  assert.equal(allowed, true);
  assert.equal(await consumeMessage(bot), false);
});

test("billing plan changes apply to every chatbot on the account", async () => {
  const { createChatbot, listChatbots, setOwnerPlan } = await import("../src/lib/store");
  const owner = randomUUID();
  await createChatbot(chatbot({ owner_id: owner }), []);
  await createChatbot(chatbot({ owner_id: owner }), []);
  await setOwnerPlan(owner, { plan: "pro", plan_status: "active" });
  const rows = await listChatbots(owner);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((r) => r.plan === "pro" && r.plan_status === "active"));
});

test("deleteChatbot frees a slot on the plan", async () => {
  const { createChatbot, deleteChatbot, getShop, listChatbots } = await import("../src/lib/store");
  const { canCreateChatbot } = await import("../src/lib/plans");
  const owner = randomUUID();
  const bot = chatbot({ owner_id: owner });
  await createChatbot(bot, []);
  assert.equal(canCreateChatbot(await listChatbots(owner)).ok, false);
  await deleteChatbot(bot.id);
  assert.equal(await getShop(bot.slug), null);
  assert.equal(canCreateChatbot(await listChatbots(owner)).ok, true);
});

// Renamed database objects -------------------------------------------------

test("migration renames create_clerk to create_chatbot and keeps an alias", () => {
  assert.match(migration, /create or replace function public\.create_chatbot\(\s*shop_data jsonb,\s*page_data jsonb,\s*max_chatbots integer default null/);
  assert.match(migration, /grant execute on function public\.create_chatbot\(jsonb, jsonb, integer\) to service_role/);
  assert.match(migration, /revoke all on function public\.create_chatbot\(jsonb, jsonb, integer\) from public, anon, authenticated/);
  // Old name stays callable during the rollout and only forwards.
  assert.match(migration, /function public\.create_clerk\(shop_data jsonb, page_data jsonb\)[\s\S]*?select public\.create_chatbot\(shop_data, page_data, null\)/);
  assert.match(migration, /chatbot_limit_reached/);
  assert.match(migration, /pg_advisory_xact_lock/);
});

test("migration adds a chatbots view that keeps RLS", () => {
  assert.match(migration, /create or replace view public\.chatbots\s+with \(security_invoker = true\) as\s+select \* from public\.shops/);
  assert.match(migration, /revoke all on public\.chatbots from anon/);
});

test("migration adds the account usage pool with RLS and an owner policy", () => {
  assert.match(migration, /create table if not exists public\.account_usage/);
  assert.match(migration, /alter table public\.account_usage enable row level security/);
  assert.match(migration, /create policy "Own usage" on public\.account_usage[\s\S]*?owner_id = auth\.uid\(\)/);
  assert.match(migration, /grant execute on function public\.consume_account_message\(uuid, uuid, integer\) to service_role/);
});

test("migration adds every chatbot setting column with safe defaults", () => {
  for (const column of [
    /bot_name text not null default 'Mae'/,
    /tone text not null default 'friendly'/,
    /leads_enabled boolean not null default true/,
    /booking_enabled boolean not null default true/,
    /languages text\[\] not null default '\{\}'/,
  ])
    assert.match(migration, column);
  // No destructive statements.
  assert.doesNotMatch(migration, /drop table|drop column|truncate|delete from/i);
});

test("app code calls create_chatbot, never create_clerk", () => {
  const files = walk(path.join(root, "src")).filter((f) => /\.(ts|tsx)$/.test(f));
  const store = readFileSync(path.join(root, "src/lib/store.ts"), "utf8");
  assert.match(store, /rpc\("create_chatbot"/);
  assert.match(store, /rpc\("consume_account_message"/);
  for (const file of files)
    assert.doesNotMatch(readFileSync(file, "utf8"), /create_clerk/, file);
});

test("no clerk naming is left in the app", () => {
  const files = walk(path.join(root, "src")).filter((f) => /\.(ts|tsx|js|css)$/.test(f));
  for (const file of files)
    assert.doesNotMatch(readFileSync(file, "utf8"), /\bclerks?\b/i, file);
});

// Chatbot settings ---------------------------------------------------------

test("chatbot name defaults to Mae", async () => {
  const { botName, publicShop } = await import("../src/lib/types");
  assert.equal(botName({ bot_name: null }), "Mae");
  assert.equal(botName({ bot_name: "  " }), "Mae");
  assert.equal(botName({ bot_name: "Juno" }), "Juno");
  const pub = publicShop(chatbot());
  assert.equal(pub.bot_name, "Mae");
  assert.equal(pub.leads_enabled, true);
  assert.equal(pub.booking_enabled, true);
  assert.deepEqual(pub.languages, []);
});

test("lead capture off removes email prompts", async () => {
  const { applyChatbotSwitches } = await import("../src/lib/answers");
  const out = applyChatbotSwitches(
    { leads_enabled: false, booking_enabled: true },
    { content: "x", sources: [], unknown: true, prompt: "email", ask_contact: true },
  );
  assert.equal(out.prompt, undefined);
  assert.equal(out.ask_contact, false);
  const handoff = applyChatbotSwitches(
    { leads_enabled: false },
    { content: "x", sources: [], unknown: true, prompt: "handoff" },
  );
  assert.equal(handoff.prompt, undefined);
});

test("booking off removes slots, visit prompts and the visit chip", async () => {
  const { applyChatbotSwitches } = await import("../src/lib/answers");
  const out = applyChatbotSwitches(
    { booking_enabled: false },
    {
      content: "x",
      sources: [],
      unknown: false,
      prompt: "booking",
      chips: ["Show more", "Request a visit"],
      slots: [
        {
          id: "s",
          service_id: "v",
          service_name: "Cut",
          starts_at: new Date().toISOString(),
          duration_min: 30,
          price: null,
        },
      ],
    },
  );
  assert.equal(out.prompt, undefined);
  assert.equal(out.slots, undefined);
  assert.deepEqual(out.chips, ["Show more"]);
});

test("booking off: a booking question never offers times", async () => {
  const { answerQuestion } = await import("../src/lib/answers");
  const bot = chatbot({
    booking_enabled: false,
    booking_link: "https://book.example/x",
  });
  const answer = await answerQuestion(bot, [], "Can I book an appointment?");
  assert.equal(answer.slots, undefined);
  assert.notEqual(answer.prompt, "booking");
  assert.notEqual(answer.prompt, "visit");
  assert.doesNotMatch(answer.content, /book\.example/);
});

test("languages setting picks the reply language", async () => {
  const { replyLanguage } = await import("../src/lib/answers");
  assert.equal(replyLanguage({ languages: [] }, "French"), "French");
  assert.equal(replyLanguage({ languages: [], auto_language: false }, "French"), null);
  assert.equal(replyLanguage({ languages: ["English", "French"] }, "French"), "French");
  assert.equal(replyLanguage({ languages: ["English", "French"] }, "German"), "English");
  assert.equal(replyLanguage({ languages: ["French"] }, null), "French");
  assert.equal(replyLanguage({ languages: ["English"] }, null), "English");
});

// Embed --------------------------------------------------------------------

test("embed gives a script snippet and an iframe option per chatbot", async () => {
  const { embedSnippets } = await import("../src/lib/embed");
  const { snippet, iframe } = embedSnippets("https://welcly.example/", "my-shop-1234", "Juno");
  assert.equal(
    snippet,
    '<script src="https://welcly.example/embed.js" data-chatbot="my-shop-1234" defer></script>',
  );
  assert.match(iframe, /src="https:\/\/welcly\.example\/a\/my-shop-1234\?embed=1"/);
  assert.match(iframe, /title="Chat with Juno"/);
  assert.match(embedSnippets("https://w.example", "x", '<b>"').iframe, /title="Chat with b"/);
});

test("embed allowlist covers the site and allowed domains only", async () => {
  const { shopOrigins } = await import("../src/lib/security");
  const origins = shopOrigins({
    site_url: "https://shop.example",
    allowed_domains: ["www.shop.example", "second-location.example"],
  });
  assert.ok(origins.has("https://shop.example"));
  assert.ok(origins.has("https://www.shop.example"));
  assert.ok(origins.has("https://second-location.example"));
  assert.ok(!origins.has("https://evil.example"));
});
