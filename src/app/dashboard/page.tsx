import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/supabase";
import { needsSecondStep } from "@/lib/security";
import {
  getLeads,
  listShops,
  messageCapForPlan,
  messagesUsed,
} from "@/lib/store";
import { unansweredQuestions } from "@/lib/feature-store";
import { SiteHeader } from "@/components/site-header";
import { CreateMae } from "@/components/create-mae";
import { canCreateChatbot, chatbotLimitMessage, PLAN_LIMITS } from "@/lib/plans";
import { botName } from "@/lib/types";
import { DRAFT_DAYS, draftDaysLeft, draftsInThisBrowser } from "@/lib/drafts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your chatbots",
  robots: { index: false, follow: false },
};

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const auth = await authClient(),
    user = auth ? (await auth.auth.getUser()).data.user : null;
  // Drafts made in this browser (not claimed yet) are listed too, so they never look lost.
  const drafts = await draftsInThisBrowser();
  if (auth && !user && !drafts.length) redirect("/login");
  if (auth && (await needsSecondStep(auth))) redirect("/login/verify?next=%2Fdashboard");
  const shops = user ? await listShops(user.id) : [];
  const allowance = canCreateChatbot(shops);

  const enriched = await Promise.all(
    shops.map(async (shop) => {
      const [used, leads, missed] = await Promise.all([
        messagesUsed(shop),
        getLeads(shop.id),
        unansweredQuestions(shop.id),
      ]);
      const cap = messageCapForPlan(shop.plan, shop.plan_status);
      const pct = Math.min(100, Math.round((used / Math.max(1, cap)) * 100));
      const host = new URL(shop.site_url).hostname.replace(/^www\./, "");
      const statusLabel = shop.paused
        ? "Paused"
        : shop.setup?.widget_seen_at
          ? `Live on ${shop.setup.widget_seen_host || host}`
          : "Ready to install";
      return {
        shop,
        host,
        used,
        cap,
        pct,
        leadsCount: leads.length,
        missedCount: missed.length,
        productsCount: (shop.catalog || []).filter((c) => c.kind === "product").length,
        isLive: Boolean(!shop.paused && shop.setup?.widget_seen_at),
        statusLabel,
      };
    }),
  );

  return (
    <>
      <SiteHeader />
      <main id="main" className="simple-main wrap">
        <h1>Your chatbots</h1>
        {user ? (
          <p className="muted">
            {PLAN_LIMITS[allowance.plan].label} plan: {allowance.used} of{" "}
            {allowance.limit} chatbot{allowance.limit === 1 ? "" : "s"} used.
            {!allowance.ok || error === "chatbot-limit"
              ? ` ${chatbotLimitMessage(allowance.plan)}`
              : ""}
          </p>
        ) : null}
        {drafts.length ? (
          <section className="draft-list" aria-labelledby="drafts-title">
            <h2 id="drafts-title">Drafts in this browser</h2>
            <p className="small muted">
              Not claimed yet. Claim one with your email to keep it; until then it only opens in
              this browser, for {DRAFT_DAYS} days after you made it.
            </p>
            <ul>
              {drafts.map((d) => {
                const left = draftDaysLeft(d);
                const host = new URL(d.site_url).hostname.replace(/^www\./, "");
                return (
                  <li key={d.id} className="draft-row">
                    <div>
                      <Link href={`/dashboard/${d.slug}`} className="draft-name">
                        {d.name}
                      </Link>
                      <p className="small muted">
                        {botName(d)} on {host}.{" "}
                        {left === 1 ? "Last day to claim it." : `${left} days left to claim it.`}
                      </p>
                    </div>
                    <Link
                      className="btn"
                      href={`/login?next=${encodeURIComponent(`/dashboard/${d.slug}`)}`}
                    >
                      Claim {botName(d)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        {enriched.length ? (
          <div className="shop-list shop-cards-rich">
            {enriched.map((item) => (
              <Link
                key={item.shop.id}
                href={`/dashboard/${item.shop.slug}`}
                className="shop-card-rich"
              >
                <div className="shop-card-top">
                  <div>
                    <h2>{item.shop.name}</h2>
                    <p className="small muted">
                      {botName(item.shop)} on {item.host}
                    </p>
                  </div>
                  <span className={`shop-status-pill${item.isLive ? " is-live" : ""}`}>
                    {item.statusLabel}
                  </span>
                </div>
                <div className="shop-card-meter">
                  <div className="shop-card-meter-bar">
                    <span style={{ width: `${item.pct}%` }} />
                  </div>
                  <p className="small muted">
                    {item.used.toLocaleString("en-GB")} of {item.cap.toLocaleString("en-GB")} messages this month
                  </p>
                </div>
                <div className="shop-card-stats small muted">
                  <span>{item.leadsCount} leads</span>
                  <span>{item.missedCount} unanswered</span>
                  <span>{item.productsCount} products</span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted">
            {drafts.length
              ? "Chatbots you claim will be listed here too."
              : "Your claimed chatbots will live here. Start by creating one."}
          </p>
        )}
        <div className="dashboard-create">
          <CreateMae />
        </div>
      </main>
    </>
  );
}
