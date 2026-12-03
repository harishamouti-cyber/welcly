import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { inflateRawSync } from "node:zlib";
import { test } from "node:test";

process.env.WELCLY_LOCAL_MODE = "true";
process.env.WELCLY_DAILY_MODEL_CALLS_DRAFT = "100000";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
for (const key of ["TOKENROUTER_API_KEY", "LLM_API_KEY", "AZURE_OPENAI_API_KEY", "ORCAROUTER_API_KEY", "AGENTROUTER_API_KEY", "GEMINI_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY", "WELCLY_VAPID_PUBLIC_KEY", "WELCLY_VAPID_PRIVATE_KEY"])
  delete process.env[key];

// #15 WooCommerce cards
test("WooCommerce simple products get WooCommerce's add-to-cart link; others link to their page", async () => {
  const { parseWooProductsJson, wooCartUrl } = await import("../src/lib/catalog");
  assert.equal(wooCartUrl({ id: 12, type: "simple", is_purchasable: true, is_in_stock: true }, "https://shop.example/any"), "https://shop.example/?add-to-cart=12");
  assert.equal(wooCartUrl({ id: 12, type: "variable", is_purchasable: true, is_in_stock: true }, "https://shop.example"), null);
  assert.equal(wooCartUrl({ id: 12, type: "simple", is_purchasable: true, is_in_stock: false }, "https://shop.example"), null);
  assert.equal(wooCartUrl({ id: "1;drop", type: "simple" }, "https://shop.example"), null);
  const [item] = parseWooProductsJson([{ id: 7, name: "Mug", type: "simple", is_purchasable: true, is_in_stock: true, permalink: "https://shop.example/p/mug", prices: { price: "1200", currency_minor_unit: 2, currency_symbol: "£" } }], "https://shop.example");
  assert.equal(item.cart_url, "https://shop.example/?add-to-cart=7");
});

// #16 WooCommerce orders
test("WooCommerce order lookup needs the right number and email, and reads tracking", async () => {
  const { lookupWooOrder, validWooKeys, wooBase } = await import("../src/lib/woo-orders");
  const orders: Record<string, object> = {
    "1042": { id: 1042, number: "1042", status: "processing", date_created: "2026-11-28T10:00:00", billing: { email: "Ana@Example.com" } },
    "77": { id: 77, number: "WC-5001", status: "completed", date_created: "2026-11-20T09:00:00", billing: { email: "bo@example.com" }, meta_data: [{ key: "_wc_shipment_tracking_items", value: [{ tracking_provider: "Royal Mail", tracking_number: "RM123", custom_tracking_link: "https://track.example/RM123" }] }] },
  };
  const seenAuth: string[] = [];
  const fetchImpl = async (url: URL, init: { headers: Record<string, string> }) => {
    seenAuth.push(init.headers.Authorization);
    assert.equal(url.origin, "https://shop.example");
    const m = url.pathname.match(/orders\/(\d+)$/);
    if (m) return orders[m[1]] ? Response.json(orders[m[1]]) : new Response("{}", { status: 404 });
    return Response.json(Object.values(orders).filter((o) => JSON.stringify(o).includes(url.searchParams.get("search") || "")));
  };
  const creds = { site: "https://shop.example", key: `ck_${"a".repeat(40)}`, secret: `cs_${"b".repeat(40)}` };
  const ok = await lookupWooOrder({ creds, orderNumber: "#1042", email: "ana@example.com", fetchImpl });
  assert.equal(ok.found, true);
  assert.match(ok.reply, /Order #1042, placed 28 November, is paid and being prepared\./);
  const wrongEmail = await lookupWooOrder({ creds, orderNumber: "1042", email: "eve@example.com", fetchImpl });
  const missing = await lookupWooOrder({ creds, orderNumber: "9999", email: "ana@example.com", fetchImpl });
  assert.equal(wrongEmail.found, false);
  assert.equal(wrongEmail.reply, missing.reply, "a wrong email looks exactly like a missing order");
  const custom = await lookupWooOrder({ creds, orderNumber: "5001", email: "BO@example.com", fetchImpl });
  assert.match(custom.reply, /Tracking with Royal Mail: RM123 https:\/\/track\.example\/RM123/);
  assert.ok(seenAuth.every((a) => a.startsWith("Basic ")));
  assert.equal(validWooKeys(creds.key, creds.secret), true);
  assert.equal(validWooKeys("ck_short", "cs_short"), false);
  assert.equal(wooBase("http://shop.example"), null, "keys are only ever sent over https");
});

// Bug fix: inbox replies saved "Q: … A: …" inside the answer
test("owner answers saved with a doubled Q/A are read as just the answer", async () => {
  const { ownerQas } = await import("../src/lib/owner-answers");
  const page = { id: "k1", shop_id: "s", url: "welcly://knowledge/k1", title: "Gift cards?", text: "Q: Gift cards?\nA: Q: Gift cards?\nA: Yes, in store.", fetched_at: "" };
  assert.equal(ownerQas([page])[0].answer, "Yes, in store.");
});

// #17 Live handoff and phone notifications
test("the chatbot steps aside for 15 minutes after the owner replies", async () => {
  const { ownerIsLive } = await import("../src/lib/live");
  const now = Date.parse("2026-12-03T12:00:00Z");
  assert.equal(ownerIsLive("2026-12-03T11:50:00Z", now), true);
  assert.equal(ownerIsLive("2026-12-03T11:44:00Z", now), false);
  assert.equal(ownerIsLive(null, now), false);
});

test("phone notifications only go to browser push services, and stay off until configured", async () => {
  const { validPushEndpoint, pushConfigured, notifyOwnerPhones } = await import("../src/lib/push");
  assert.equal(validPushEndpoint("https://fcm.googleapis.com/fcm/send/abc"), true);
  assert.equal(validPushEndpoint("https://web.push.apple.com/abc"), true);
  assert.equal(validPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc"), true);
  assert.equal(validPushEndpoint("https://evil.example/fcm.googleapis.com"), false);
  assert.equal(validPushEndpoint("http://fcm.googleapis.com/x"), false);
  assert.equal(pushConfigured(), false);
  assert.equal(await notifyOwnerPhones("shop", { title: "t", body: "b", url: "/" }), 0);
});

// #20 Weekly report
test("weekly report: answered, time saved, contacts, open questions; nothing for a quiet week", async () => {
  const { weeklyReport, timeSaved } = await import("../src/lib/weekly-report");
  assert.equal(timeSaved(25), "50 minutes");
  assert.equal(timeSaved(214), "7 hours");
  assert.equal(timeSaved(40), "1.5 hours");
  const base = { shopName: "Northbank <Coffee>", botName: "Mae", dashboardUrl: "https://welcly.example/dashboard/nb", leads: 12, bookings: 0, handoffs: 2, topQuestions: [{ question: "Do you ship to Canada?", count: 9 }], topMissed: [{ question: "Do you sell gift cards?", count: 3 }] };
  const r = weeklyReport({ ...base, questions: 220, missed: 6, openMissed: 4, sales: { orders: 3, revenue: "£84" } })!;
  assert.equal(r.subject, "Mae answered 214 questions at Northbank <Coffee> this week");
  assert.match(r.text, /saving about 7 hours/);
  assert.match(r.text, /12 visitors left an email or phone number/);
  assert.match(r.text, /2 visitors asked for a person/);
  assert.match(r.text, /£84 in sales from 3 orders after chatting/);
  assert.match(r.text, /4 questions the chatbot could not answer/);
  assert.match(r.text, /Do you sell gift cards\? \(asked 3 times\)/);
  assert.match(r.html, /Northbank &lt;Coffee&gt;/);
  assert.doesNotMatch(r.html, /<Coffee>/);
  assert.equal(weeklyReport({ ...base, questions: 0, missed: 0, leads: 0 }), null);
});

// #21 FAQ suggestions
test("FAQ suggestions: owner answers not on the site yet, once each, safe to paste", async () => {
  const { faqSuggestions, faqHtml, answeredByOwner } = await import("../src/lib/faq");
  const pages = [
    { id: "p", shop_id: "s", url: "https://shop.example/faq", title: "FAQ", text: "Returns: unopened bags within 30 days of delivery are fine.", fetched_at: "" },
    { id: "k1", shop_id: "s", url: "welcly://knowledge/k1", title: "Gift cards?", text: "Q: Do you sell gift cards?\nA: Yes, in store from £10.", fetched_at: "" },
    { id: "k2", shop_id: "s", url: "welcly://knowledge/k2", title: "Gift cards", text: "Q: do you sell gift cards\nA: Yes, in store.", fetched_at: "" },
    { id: "k3", shop_id: "s", url: "welcly://knowledge/k3", title: "Returns", text: "Q: Can I return a bag?\nA: Returns: unopened bags within 30 days of delivery are fine.", fetched_at: "" },
    { id: "k4", shop_id: "s", url: "welcly://knowledge/k4", title: "Script", text: "Q: Is </script><b>x</b> ok?\nA: Use \"quotes\" & <tags>.", fetched_at: "" },
  ];
  const items = faqSuggestions(pages);
  assert.deepEqual(items.map((i) => i.question), ["Do you sell gift cards?", "Is </script><b>x</b> ok?"]);
  const html = faqHtml(items);
  assert.match(html, /"@type":"FAQPage"/);
  assert.equal((html.match(/<\/script>/g) || []).length, 1, "only the real closing tag");
  assert.match(html, /&lt;tags&gt;/);
  assert.equal(answeredByOwner("Do you sell gift cards?", pages), true);
  assert.equal(answeredByOwner("Do you deliver to Spain?", pages), false);
});

// #22 WordPress plugin
test("the WordPress plugin zip holds a safe plugin for this chatbot", async () => {
  const { wordpressPluginZip, wordpressPluginPhp } = await import("../src/lib/wordpress-plugin");
  const zip = wordpressPluginZip({ baseUrl: "https://welcly.vercel.app", slug: "northbank-coffee", shopName: "Bob's */ <Shop>" });
  // Walk the local file headers and inflate each entry.
  const files: Record<string, string> = {};
  let o = 0;
  while (zip.readUInt32LE(o) === 0x04034b50) {
    const size = zip.readUInt32LE(o + 18);
    const nameLen = zip.readUInt16LE(o + 26);
    const name = zip.subarray(o + 30, o + 30 + nameLen).toString();
    files[name] = inflateRawSync(zip.subarray(o + 30 + nameLen, o + 30 + nameLen + size)).toString();
    o += 30 + nameLen + size;
  }
  assert.deepEqual(Object.keys(files), ["welcly-chatbot/welcly-chatbot.php", "welcly-chatbot/readme.txt"]);
  const php = files["welcly-chatbot/welcly-chatbot.php"];
  assert.match(php, /Plugin Name: Welcly chatbot/);
  assert.match(php, /esc_url\('https:\/\/welcly\.vercel\.app\/embed\.js'\)/);
  assert.match(php, /esc_attr\('northbank-coffee'\)/);
  assert.equal((php.match(/\*\//g) || []).length, 1, "the shop name cannot close the header comment");
  assert.match(php, /Bob’s/);
  assert.throws(() => wordpressPluginPhp({ baseUrl: "https://welcly.vercel.app", slug: "x'); evil(); //", shopName: "x" }));
});

// #23 Sales after chatting
test("sales count only orders from carts tagged in a chat, within the week asked", async () => {
  const { attributeShopifyOrder, attributedSince, chatTagOf } = await import("../src/lib/revenue");
  const tag = [{ name: "welcly_chat", value: "8d5bea86-e319-409f-88a9-7099b93cf983" }];
  assert.equal(chatTagOf({ note_attributes: tag }), tag[0].value);
  const t = Date.parse("2026-12-01T10:00:00Z");
  let setup = attributeShopifyOrder(undefined, { id: 1, currency: "GBP", subtotal_price: "40.00", note_attributes: tag }, t).setup;
  setup = attributeShopifyOrder(setup, { id: 2, subtotal_price: "25.50", note_attributes: tag }, t + 86400_000 * 8).setup;
  assert.equal(setup.sales_currency, "£");
  assert.equal(setup.chat_orders, 2);
  assert.deepEqual(attributedSince(setup, t + 86400_000), { orders: 1, cents: 2550 });
});

// #18 WhatsApp and Instagram
test("Meta webhooks: signature checked, customer text messages read, echoes ignored", async () => {
  const { verifyMetaSignature, parseMetaWebhook, formatForChannel } = await import("../src/lib/channels");
  const body = JSON.stringify({ hello: "world" });
  const sig = `sha256=${createHmac("sha256", "a".repeat(32)).update(body).digest("hex")}`;
  assert.equal(verifyMetaSignature(body, sig, "a".repeat(32)), true);
  assert.equal(verifyMetaSignature(body + " ", sig, "a".repeat(32)), false);
  assert.equal(verifyMetaSignature(body, "sha256=00", "a".repeat(32)), false);
  assert.equal(verifyMetaSignature(body, null, "a".repeat(32)), false);
  const wa = parseMetaWebhook({ object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { metadata: { phone_number_id: "1111" }, messages: [{ id: "wamid.1", from: "447700900000", type: "text", text: { body: "Do you ship to Canada?" } }, { id: "wamid.2", from: "447700900000", type: "image" }] } }] }] });
  assert.deepEqual(wa, [{ channel: "whatsapp", id: "wamid.1", from: "447700900000", to: "1111", text: "Do you ship to Canada?" }]);
  const ig = parseMetaWebhook({ object: "instagram", entry: [{ id: "2222", messaging: [{ sender: { id: "u1" }, recipient: { id: "2222" }, message: { mid: "m1", text: "Hi" } }, { sender: { id: "2222" }, recipient: { id: "u1" }, message: { mid: "m2", text: "echo", is_echo: true } }] }] });
  assert.deepEqual(ig.map((m) => m.id), ["m1"]);
  const long = formatForChannel({ content: "x".repeat(2000), sources: [{ title: "S", url: "https://shop.example/shipping#:~:text=x", quote: "" }] }, "instagram");
  assert.ok(long.length <= 1000);
  assert.match(long, /Source: https:\/\/shop\.example\/shipping$/);
});

test("a WhatsApp message is answered from the pages, once, and goes to the owner while they are live", async () => {
  const { handleChannelMessage } = await import("../src/lib/channel-reply");
  const { demoShop } = await import("../src/lib/demo");
  const { touchConversation, channelConversation } = await import("../src/lib/feature-store");
  const { cacheClear } = await import("../src/lib/answer-cache");
  cacheClear();
  const shop = { ...demoShop, slug: `wa-test-${Date.now()}` };
  const secrets = { whatsapp: { phone_number_id: "1111", token: "tok" }, meta_app_secret: "a".repeat(32) };
  const sent: Array<{ url: string; body: { to: string; text: { body: string } } }> = [];
  const fetchImpl = async (url: string, init: RequestInit) => {
    sent.push({ url, body: JSON.parse(String(init.body)) });
    return Response.json({ messages: [{ id: "wamid.out" }] });
  };
  const from = `44770${Date.now() % 1000000}`;
  const msg = { channel: "whatsapp" as const, id: `wamid.${Date.now()}`, from, to: "1111", text: "Do you ship to Canada?" };
  assert.equal(await handleChannelMessage(shop, secrets, msg, { fetchImpl }), "answered");
  assert.equal(sent.length, 1);
  assert.match(sent[0].url, /graph\.facebook\.com\/v[\d.]+\/1111\/messages$/);
  assert.equal(sent[0].body.to, from);
  assert.match(sent[0].body.text.body, /Canada/);
  // Meta redelivers the same message: no second reply.
  assert.equal(await handleChannelMessage(shop, secrets, msg, { fetchImpl }), "duplicate");
  // A message for a number this shop didn't connect is ignored.
  assert.equal(await handleChannelMessage(shop, secrets, { ...msg, id: "x1", to: "9999" }, { fetchImpl }), "not-connected");
  // The owner replied a minute ago: the next message goes to them, not the chatbot.
  const { conversation } = await channelConversation(shop.id, "whatsapp", from, "x");
  await touchConversation(conversation.id, { owner_active_at: new Date().toISOString() });
  assert.equal(await handleChannelMessage(shop, secrets, { ...msg, id: `${msg.id}-2`, text: "Thanks!" }, { fetchImpl }), "to-owner");
  assert.equal(sent.length, 1);
});

test("the widget tags Shopify carts during a chat and offers help before leaving", async () => {
  const { GET } = await import("../src/app/embed.js/route");
  const js = await (await GET()).text();
  assert.match(js, /welclyChatted/);
  assert.match(js, /window\.Shopify/);
  assert.match(js, /\/cart\/update\.js/);
  assert.match(js, /welcly_chat/);
  assert.match(js, /checkout\|cart/);
  assert.match(js, /mouseout/); // computers: mouse heads for the tab bar
  assert.match(js, /addEventListener\('scroll'/); // phones: quick swipe back up after reading down
  assert.match(js, /visibilitychange/); // back from another app or tab
  assert.match(js, /\{passive:true\}/); // never slows scrolling
  assert.ok(Buffer.byteLength(js) < 9728);
});
