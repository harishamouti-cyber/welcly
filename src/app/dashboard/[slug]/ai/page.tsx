import type { Metadata } from "next";
import { CheckCircle, Circle } from "@phosphor-icons/react/dist/ssr";
import { ownedShop } from "@/lib/dashboard";
import { getPages } from "@/lib/store";
import { appUrl } from "@/lib/config";
import { visibilityChecks } from "@/lib/ai-visibility";
import { probeAiSignals } from "@/lib/ai-visibility-probe";
import { mcpCallsThisWeek } from "@/lib/mcp";
import { getShopMetrics } from "@/lib/metrics";
import { DashboardShell } from "@/components/dashboard-shell";
import { CopyBox } from "@/components/copy-box";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Found by AI", robots: { index: false, follow: false } };

/** "Can ChatGPT find your shop?": verifiable readiness checks, hosted feeds and MCP server. */
export default async function AiVisibilityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const shop = await ownedShop(slug, "/ai");
  const origin = new URL(shop.site_url).origin.replace(/^http:/, "https:");
  const [pages, weekMetrics] = await Promise.all([
    getPages(shop.id),
    getShopMetrics(shop.id, { days: 7 }),
  ]);
  const catalog = shop.catalog || [];
  const signals = await probeAiSignals(origin, catalog, pages);
  const { passed, total, checks } = visibilityChecks({
    catalog,
    pages,
    ...signals,
  });
  const base = `${appUrl.replace(/\/$/, "")}/api/shops/${shop.slug}`;
  const mcpWeek = mcpCallsThisWeek(shop.setup) + (weekMetrics.mcp_call?.count || 0);
  return (
    <DashboardShell shop={shop} active="/ai">
      <div className="dashboard-heading">
        <h1>Can ChatGPT find your shop?</h1>
        <p>
          More shoppers now ask ChatGPT, Google and other assistants what to buy. This checks
          whether they can read your shop, and keeps your product feeds and summary up to date.
        </p>
      </div>
      <section className="studio-card" aria-labelledby="score-title">
        <h2 id="score-title">
          Readiness: <span className="studio-stat">{passed}</span>
          <span className="small muted"> of {total} checks passed</span>
        </h2>
        <ul className="ai-checks">
          {checks.map((c) => (
            <li key={c.id} className={c.ok ? "is-ok" : "is-todo"}>
              <span aria-hidden="true">
                {c.ok ? (
                  <CheckCircle size={18} weight="fill" />
                ) : (
                  <Circle size={18} weight="regular" />
                )}
              </span>{" "}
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
        <p className="small">Product feed (JSON): for ChatGPT and AI shopping tools</p>
        <CopyBox text={`${base}/feed`} openHref={`${base}/feed`} />
        <p className="small">Product feed (XML): Google Merchant Center RSS format</p>
        <CopyBox text={`${base}/feed.xml`} openHref={`${base}/feed.xml`} />
        <p className="small muted">
          To use llms.txt, open it, save it, and upload it to your website’s main folder as
          /llms.txt. Products missing a price, currency, photo or stock status are left out of the
          feeds rather than guessed.
        </p>
      </section>
      <section className="studio-card" aria-labelledby="mcp-title">
        <h2 id="mcp-title">Let ChatGPT and Claude ask your shop</h2>
        <p className="small">
          {mcpWeek > 0
            ? `AI assistants asked your shop ${mcpWeek.toLocaleString("en-GB")} ${mcpWeek === 1 ? "time" : "times"} this week.`
            : "No AI assistant requests recorded this week yet."}
        </p>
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
