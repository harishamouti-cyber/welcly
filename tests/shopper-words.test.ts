import { test } from "node:test";
import assert from "node:assert/strict";

const page = (text: string) => ({ id: "p", shop_id: "s", url: "https://knit.example/", title: "Knit Co", fetched_at: "", text });
const site = [page("Hand-knitted sweaters and cardigans in merino wool. Free delivery over £50. Returns within 30 days.")];

test("words shoppers use in several chats that the site never uses", async () => {
  const { shopperWords } = await import("../src/lib/shopper-words");
  const rows = [
    { content: "Do you have any jumpers?", conversation_id: "a" },
    { content: "Hi! Is the jumper itchy?", conversation_id: "b" },
    { content: "do you sell jumpers for kids", conversation_id: "c" },
    { content: "Do you sell cardigans?", conversation_id: "d" }, // on the site
    { content: "Thanks, that's great", conversation_id: "e" }, // chat words
    { content: "Thanks so much!", conversation_id: "f" },
    { content: "Is delivery free?", conversation_id: "g" }, // on the site
    { content: "Do you do balaclavas?", conversation_id: "h" }, // only one chat
    { content: "¿Tienen jerséis para niños?", conversation_id: "i" }, // Spanish, left out
    { content: "¿Hacen envíos a niños?", conversation_id: "j" },
  ];
  const found = shopperWords(rows, site);
  assert.deepEqual(found, [{ word: "jumpers", count: 3 }]);
  assert.ok(!found.some((w) => /thank|great|cardigan|deliver|balaclava|nino|jersei/.test(w.word)), JSON.stringify(found));
});

test("product names count as the site's words", async () => {
  const { shopperWords } = await import("../src/lib/shopper-words");
  const rows = [
    { content: "beanie?", conversation_id: "a" },
    { content: "do you have a beanie", conversation_id: "b" },
  ];
  assert.equal(shopperWords(rows, site).length, 1);
  assert.equal(shopperWords(rows, site, ["Merino Beanie"]).length, 0);
});
