import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { getPages } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { fetchShopApi } from "@/lib/crawler";
import { visibilityChecks } from "@/lib/ai-visibility";
import { DashboardShell } from "@/components/dashboard-shell";
import { CopyBox } from "@/components/copy-box";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Found by AI", robots: { index: false, follow: false } };

async function readText(url: URL) {
  try {
    const res = await fetchShopApi(url, { timeoutMs: 4000, headers: { accept: "text/plain" } });
    if (!res.ok) return null;
    return (await res.text()).slice(0, 50_000);
  } catch {
    return null;
  }
}

/** "Can ChatGPT find your shop?": readiness score and the hosted llms.txt and product feed. */
export default async function AiVisibilityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await ownedShop(slug, "/ai");
  const origin = new URL(shop.site_url).origin.replace(/^http:/, "https:");
  const [pages, robots, llms] = await Promise.all([
    getPages(shop.id),
    readText(new URL("/robots.txt", origin)),
    readText(new URL("/llms.txt", origin)),
  ]);
  const { score, checks } = visibilityChecks({
    catalog: shop.catalog || [],
    pages,
    robots,
    hasLlmsTxt: Boolean(llms && /^#\s/m.test(llms)),
  });
  const base = `${appUrl.replace(/\/$/, "")}/api/shops/${shop.slug}`;
  return (
    <DashboardShell shop={shop} active="/ai">
      <div className="dashboard-heading">
        <h1>Can ChatGPT find your shop?</h1>
        <p>
          More shoppers now ask ChatGPT, Google and other assistants what to buy. This checks
          whether they can read your shop, and gives you two files that describe it for them.
        </p>
      </div>
      <section className="studio-card" aria-labelledby="score-title">
        <h2 id="score-title">
          Readiness: <span className="studio-stat">{score}</span>
          <span className="small muted"> / 100</span>
        </h2>
        <ul className="ai-checks">
          {checks.map((c) => (
            <li key={c.id} className={c.ok ? "is-ok" : "is-todo"}>
              <span aria-hidden="true">{c.ok ? "✓" : "○"}</span>{" "}
              <span>
                <strong>{c.label}</strong>
                <span className="sr-only">{c.ok ? " (done)" : " (to do)"}</span>
                {c.ok ? null : <span className="small muted"> {c.fix}</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="studio-card" aria-labelledby="files-title">
        <h2 id="files-title">Files Welcly keeps up to date for you</h2>
        <p className="small muted">
          Built only from your public pages and products, refreshed every time Welcly re-reads your
          site.
        </p>
        <p className="small">llms.txt: a short summary of your shop, policies and products</p>
        <CopyBox text={`${base}/llms`} openHref={`${base}/llms`} />
        <p className="small">Product feed: each product’s title, price, photo, link and stock</p>
        <CopyBox text={`${base}/feed`} openHref={`${base}/feed`} />
        <p className="small muted">
          To use the llms.txt, open it, save it, and upload it to your website’s main folder as
          llms.txt. The product feed link can be given to shopping programmes that ask for one.
        </p>
      </section>
      <section className="studio-card" aria-labelledby="mcp-title">
        <h2 id="mcp-title">Let ChatGPT and Claude ask your shop</h2>
        <p className="small muted">
          AI assistants can connect to this address and ask your shop questions, or search your
          products, for the people using them. Answers come only from your pages, with the page
          they came from, and say so when your site doesn’t answer. Nothing is written or bought.
        </p>
        <CopyBox text={`${base}/mcp`} />
        <ul className="small studio-steps">
          <li>
            <strong>Claude:</strong> Settings, Connectors, Add custom connector, then paste the
            address.
          </li>
          <li>
            <strong>ChatGPT:</strong> Settings, Apps and connectors, Create (developer mode), then
            paste the address.
          </li>
          <li>
            <strong>Anything else that speaks MCP:</strong> use the address as a Streamable HTTP
            server with no sign-in.
          </li>
        </ul>
        {!shop.owner_id ? (
          <p className="small muted">It switches on once you claim this chatbot.</p>
        ) : null}
      </section>
    </DashboardShell>
  );
}
