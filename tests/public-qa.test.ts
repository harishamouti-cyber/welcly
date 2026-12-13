import { test } from "node:test";
import assert from "node:assert/strict";

const qaPage = (n: number, q: string, a: string) => ({ id: `k${n}`, shop_id: "s", url: `welcly://knowledge/${n}`, title: q, fetched_at: "", text: `Q: ${q}\nA: ${a}` });
const pqa = (title: string, question: string, answer: string, status: "pending" | "approved" | "hidden") => ({
  id: question, shop_id: "s", product_path: "/products/x", product_title: title, question, question_key: question, answer, status, asked: 1, created_at: "",
});

test("only the owner's answers and approved, answered product questions are published", async () => {
  const { publicQa, publicQaJsonLd } = await import("../src/lib/public-qa");
  const qa = publicQa(
    [qaPage(1, "Do you do gift wrap?", "Yes, £3 at checkout."), qaPage(2, "do you do gift wrap", "Yes.")],
    [
      pqa("Linen Apron", "Does it have pockets?", "Yes, two.", "approved"),
      pqa("Linen Apron", "Is it itchy?", "No.", "pending"),
      pqa("Linen Apron", "Is the strap adjustable?", "", "approved"),
      pqa("Tote", "How big is it?", "40 x 35 cm.", "hidden"),
    ],
  );
  assert.deepEqual(qa.general, [{ question: "Do you do gift wrap?", answer: "Yes, £3 at checkout." }]);
  assert.deepEqual(qa.products, [{ title: "Linen Apron", items: [{ question: "Does it have pockets?", answer: "Yes, two." }] }]);
  const ld = publicQaJsonLd(qa)!;
  assert.equal(ld["@type"], "FAQPage");
  assert.equal(ld.mainEntity.length, 2);
  assert.equal(publicQaJsonLd({ general: [], products: [] }), null);
});
