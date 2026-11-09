import { randomUUID } from "node:crypto";
import { answerQuestion, retrieve } from "../src/lib/answers.ts";
import { demoShop, demoPages } from "../src/lib/demo.ts";
import { chunkPages } from "../src/lib/rag/chunk.ts";
import { appendChunks } from "../src/lib/store.ts";

const id = randomUUID();
const pages = demoPages.map((p) => ({
  ...p,
  id: randomUUID(),
  shop_id: id,
}));
const shop = { ...demoShop, id, slug: "t-" + id.slice(0, 8) };
await appendChunks(id, chunkPages(pages));
console.log(
  "retrieve",
  retrieve("What is the price of the blue vase?", pages).map((m) => ({
    score: m.score,
    text: m.text.slice(0, 100),
  })),
);
const a = await answerQuestion(
  shop,
  pages,
  "What is the price of the blue vase?",
);
console.log(JSON.stringify(a, null, 2));
