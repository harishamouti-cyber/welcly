import type { Metadata } from "next";
import Link from "next/link";
import { ownedShop } from "@/lib/dashboard";
import {
  getLeads,
  getPages,
  messagesUsed,
  messageCapForPlan,
} from "@/lib/store";
import { listTests } from "@/lib/answer-tests";
import { setupSteps } from "@/lib/setup";
import { DashboardShell } from "@/components/dashboard-shell";
import { CopyBox } from "@/components/copy-box";
import { CrawlProgress } from "@/components/crawl-progress";
import { ResyncPanel } from "@/components/resync-panel";
import { SetupChecklist } from "@/components/setup-checklist";
import { Arrow } from "@/components/brand";
import { appUrl } from "@/lib/config";
import { groupPages } from "@/lib/page-kinds";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your chatbot",
  robots: { index: false, follow: false },
};

export default async function StudioHome({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await ownedShop(slug);
  const [pages, leads, tests, used] = await Promise.all([
    getPages(shop.id),
    getLeads(shop.id),
    listTests(shop.id),
    messagesUsed(shop),
  ]);
  const host = new URL(shop.site_url).hostname.replace(/^www\./, "");
  const sitePages = pages.filter((p) => !p.url.startsWith("welcly://"));
  const groups = groupPages(sitePages);
  const running =
    shop.crawl_status === "running" || shop.crawl_status === "pending";
  const steps = setupSteps(shop, pages, tests);
  const cap = messageCapForPlan(shop.plan, shop.plan_status);
  const bot = shop.bot_name || "Mae";
  // Drafts can be handed over as a demo: the link carries this browser's claim token.
  const draftToken = !shop.owner_id ? (await cookies()).get(`welcly-draft-${shop.id}`)?.value : undefined;
  const liveHost = shop.setup?.widget_seen_at
    ? shop.setup.widget_seen_host || host
    : null;

  return (
    <DashboardShell shop={shop} active="">
      <header className="studio-page-head">
        <p className="studio-status">
          <span
            className={`status-dot${liveHost ? " is-live" : ""}`}
            aria-hidden="true"
          />
          {shop.paused
            ? `${bot} is paused and only taking emails. Turn it back on in Settings.`
            : running
              ? `${bot} is still reading your site`
              : liveHost
                ? `Live on ${liveHost}`
                : `${bot} is ready, not on your site yet`}
        </p>
        <h1>{shop.name}</h1>
        <p className="muted">
          {bot} answers only from {host}. Try it in the panel beside this page.
        </p>
      </header>

      {running && (
        <CrawlProgress
          slug={slug}
          initial={{
            status: shop.crawl_status || "ready",
            done: shop.crawl_pages_done || pages.length,
            total: shop.crawl_pages_total || pages.length,
            titles: pages
              .slice()
              .reverse()
              .map((p) => p.title)
              .slice(0, 5),
          }}
        />
      )}

      <SetupChecklist steps={steps} />

      <section className="studio-stats" aria-label="This month">
        <div>
          <p className="small muted">Messages this month</p>
          <p className="studio-stat">
            {used.toLocaleString("en-GB")}
            <span> of {cap.toLocaleString("en-GB")}</span>
          </p>
        </div>
        <div>
          <p className="small muted">Leads</p>
          <p className="studio-stat">{leads.length}</p>
        </div>
        <div>
          <p className="small muted">Pages read</p>
          <p className="studio-stat">
            {sitePages.length}
            <span>
              {" "}
              {groups.products.length} products, {groups.policies.length}{" "}
              policies
            </span>
          </p>
        </div>
      </section>

      <div className="studio-two">
        {draftToken ? (
          <section className="studio-card">
            <h2>Hand it over as a demo</h2>
            <p className="small muted">
              Made this for someone else&apos;s business? Send them this link. They can try it and keep
              it with their own email. Anyone with the link can keep it, so send it only to the
              owner.
            </p>
            <CopyBox
              text={`${appUrl}/claim/${slug}/${draftToken}`}
              label="Copy demo link"
              openHref={`/demo/${slug}`}
              variant="inline"
            />
          </section>
        ) : null}

        <section className="studio-card">
          <h2>Share it without installing</h2>
          <p className="small muted">
            A page with just your chatbot, for an email, your bio or a QR code.
          </p>
          <CopyBox
            text={`${appUrl}/a/${slug}`}
            label="Copy public link"
            openHref={`/a/${slug}`}
            variant="inline"
          />
        </section>

        <section className="studio-card">
          <div className="studio-card-head">
            <h2>Recent leads</h2>
            <Link className="text-link" href={`/dashboard/${slug}/leads`}>
              All leads
              <Arrow />
            </Link>
          </div>
          {leads.length ? (
            <ul className="studio-leads">
              {leads.slice(0, 4).map((lead) => (
                <li key={lead.id}>
                  <a href={`mailto:${lead.email}`}>{lead.email}</a>
                  <span className="small muted">
                    {lead.kind === "visit" ? "Visit" : "Email"},{" "}
                    {new Date(lead.created_at).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      timeZone: "UTC",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="small muted">
              When a visitor leaves an email, it shows up here.
            </p>
          )}
        </section>
      </div>

      {shop.setup?.last_changes ? (
        <p className="studio-changes small">
          <strong>
            Last re-read
            {shop.setup.last_changes_at
              ? `, ${new Date(shop.setup.last_changes_at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`
              : ""}
            :
          </strong>{" "}
          {shop.setup.last_changes}
        </p>
      ) : null}

      <ResyncPanel
        slug={slug}
        interval={shop.resync_interval || "off"}
        lastSynced={shop.last_synced_at || shop.catalog_fetched_at}
      />
    </DashboardShell>
  );
}
