import test from "node:test";
import assert from "node:assert/strict";

process.env.WELCLY_LOCAL_MODE = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
for (const key of ["TOKENROUTER_API_KEY", "LLM_API_KEY", "AZURE_OPENAI_API_KEY", "ORCAROUTER_API_KEY", "AGENTROUTER_API_KEY", "GEMINI_API_KEY", "GROQ_API_KEY", "OPENROUTER_API_KEY"])
  delete process.env[key];

const SL = "https://bloomsalon.example";
const pages = [
  { id: "home", shop_id: "bloom", url: SL + "/", title: "Bloom Salon", fetched_at: "", text: "A friendly hair and nails salon in Leeds city centre, at 5 Albion Place, Leeds LS1 6JL. Open Tuesday to Saturday, 9am to 6pm." },
  { id: "prices", shop_id: "bloom", url: SL + "/prices", title: "Price list", fetched_at: "", text: "Men's cut £25 (30 mins). Gel nails £30 (45 mins). Balayage from £120 (3 hours)." },
  { id: "blog", shop_id: "bloom", url: SL + "/blog/summer-hair", title: "Summer hair tips", fetched_at: "", text: "Use a heat protector before blow drying." },
];

async function withModel(reply: object | null, run: (answer: (q: string, opts?: object) => Promise<{ content: string; unknown?: boolean; sources: { url: string }[] }>, sent: string[]) => Promise<void>) {
  const [{ answerQuestion }, { setProviderFetch }, { demoShop }] = await Promise.all([
    import("../src/lib/answers"),
    import("../src/lib/providers"),
    import("../src/lib/demo"),
  ]);
  const sent: string[] = [];
  process.env.TOKENROUTER_API_KEY = "test-key";
  setProviderFetch(async (_url, init) => {
    sent.push(String(init?.body || ""));
    if (!reply) return new Response("down", { status: 500 });
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  const shop = { ...demoShop, id: `bloom-${Math.random()}`, slug: "bloom", name: "Bloom Salon", catalog: [], starter_questions: [] };
  try {
    await run((q, opts) => answerQuestion(shop as never, pages as never, q, opts as never) as never, sent);
  } finally {
    setProviderFetch(null);
    delete process.env.TOKENROUTER_API_KEY;
  }
}

test("when search finds nothing, the model reads the shop's key pages and answers with a checked quote", async () => {
  await withModel(
    { unknown: false, citations: [{ page_id: "home", quote: "at 5 Albion Place, Leeds LS1 6JL" }], answer: "We're at 5 Albion Place, Leeds LS1 6JL, in the city centre." },
    async (ask, sent) => {
      const a = await ask("Where are you?");
      assert.equal(a.unknown, false);
      assert.match(a.content, /Albion Place/);
      assert.equal(a.sources[0].url.split("#")[0], SL + "/");
      // The model was given the home page, never the blog post.
      assert.ok(sent.some((b) => b.includes("Albion Place")));
      assert.ok(!sent.some((b) => b.includes("heat protector")));
    },
  );
});

test("a quote the pages don't contain is refused, and no random page is quoted instead", async () => {
  await withModel(
    { unknown: false, citations: [{ page_id: "home", quote: "Free parking behind the salon" }], answer: "Yes, there's free parking behind the salon for 2 hours." },
    async (ask) => {
      const a = await ask("Where can I park?");
      assert.equal(a.unknown, true, a.content);
      assert.doesNotMatch(a.content, /parking|Albion/);
    },
  );
});

test("when the model says it doesn't know, or every model is down, the shopper hears 'I don't know'", async () => {
  await withModel({ unknown: true, citations: [], answer: "" }, async (ask) => {
    assert.equal((await ask("Do you do eyelash extensions?")).unknown, true);
  });
  await withModel(null, async (ask) => {
    // (A different question from the first test: a checked answer is reused from the cache.)
    const a = await ask("Whereabouts is the salon?");
    assert.equal(a.unknown, true);
    assert.doesNotMatch(a.content, /Albion|Men's cut/);
  });
});

test("the model reads the shop's own pages, most relevant first, never an unrelated blog post", async () => {
  const { keyPagesForModel } = await import("../src/lib/answers");
  assert.deepEqual(keyPagesForModel(pages as never, null, "How much is gel nails?").map((p) => p.page_id), ["prices", "home"]);
  assert.deepEqual(keyPagesForModel(pages as never, null, "Where are you?").map((p) => p.page_id), ["home", "prices"]);
  // The blog post joins only when it shares the question's words.
  assert.ok(keyPagesForModel(pages as never, null, "Do I need a heat protector?").some((p) => p.page_id === "blog"));
});

test("a helpful partial answer is shown, still counted as a question the site doesn't answer", async () => {
  await withModel(
    {
      unknown: true,
      citations: [{ page_id: "home", quote: "Open Tuesday to Saturday, 9am to 6pm." }],
      answer: "We're open Tuesday to Saturday, 9am to 6pm, so I can't see Sunday hours. Want me to ask the team?",
    },
    async (ask) => {
      const a = await ask("Are you open on Sunday mornings for weddings?");
      assert.equal(a.unknown, true);
      assert.match(a.content, /Tuesday to Saturday/);
    },
  );
});

test("a question about where the shop is never sends stockists' pages to the model", async () => {
  const { answerQuestion } = await import("../src/lib/answers");
  const { setProviderFetch } = await import("../src/lib/providers");
  const { demoShop } = await import("../src/lib/demo");
  const A = "https://ana.example";
  const ana = [
    { id: "h", shop_id: "a", url: A + "/", title: "Ana Ceramics", fetched_at: "", text: "Handmade ceramics by Ana. Every piece is thrown by hand." },
    { id: "s", shop_id: "a", url: A + "/stockists", title: "Stockists", fetched_at: "", text: "Fig Ojai is based in Ojai, California: 327 E. Ojai Ave, Ojai, CA 93023." },
  ];
  const sent: string[] = [];
  process.env.TOKENROUTER_API_KEY = "test-key";
  setProviderFetch(async (_u, init) => {
    sent.push(String(init?.body || ""));
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ unknown: true, citations: [], answer: "" }) } }] }), { status: 200 });
  });
  try {
    const a = await answerQuestion({ ...demoShop, id: "ana", slug: "ana", name: "Ana Ceramics", catalog: [], starter_questions: [] } as never, ana as never, "Where are you based?");
    assert.equal(a.unknown, true);
    assert.doesNotMatch(a.content, /Ojai/);
    assert.ok(!sent.some((b) => b.includes("Ojai")), "stockist page was sent");
  } finally {
    setProviderFetch(null);
    delete process.env.TOKENROUTER_API_KEY;
  }
});

test("the demo shop's site-relative pages reach the model too", async () => {
  const { keyPagesForModel } = await import("../src/lib/answers");
  const { demoPages } = await import("../src/lib/demo");
  assert.ok(keyPagesForModel(demoPages as never, null, "Is there parking?").length >= 2);
});
