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
import { conversationStats, feedbackStats, unansweredQuestions, unhelpfulAnswers } from "@/lib/feature-store";
import { setupSteps } from "@/lib/setup";
import { answeredByOwner } from "@/lib/faq";
import { DashboardShell } from "@/components/dashboard-shell";
import { CrawlProgress } from "@/components/crawl-progress";
import { NextStep } from "@/components/next-step";
import { OneThingCard } from "@/components/one-thing-card";
import { oneThing } from "@/lib/one-thing";
import { faqStatus } from "@/lib/faq";
import { demandNotStocked, recentShopperQuestions } from "@/lib/demand";
import { listProductQa } from "@/lib/product-qa";

import { QuickSetup } from "@/components/quick-setup";
import { NeedsYou } from "@/components/needs-you";
import { testStreak } from "@/lib/answer-tests";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react/dist/ssr";

function HealthIcon({ ok }: { ok: boolean }) {
  return ok ? (
    <CheckCircle className="health-icon" size={20} weight="fill" aria-label="Good" />
  ) : (
    <WarningCircle className="health-icon" size={20} weight="fill" aria-label="Needs a look" />
  );
}
import { FirstAnswers } from "@/components/first-answers";
import { AnswerChangesCard, ConflictsCard } from "@/components/review-cards";
import { findConflicts, findPriceMismatches } from "@/lib/conflicts";
import { Arrow } from "@/components/brand";
import { daysAgoIso, groupPages, summarizeLearned } from "@/lib/page-kinds";
import { formatRevenue, lastMonthSales } from "@/lib/revenue";
import { getShopMetrics } from "@/lib/metrics";
import { offerStatsSummary } from "@/lib/offer";
import { PLAN_LIMITS } from "@/lib/plans";
import { changeLabel, weekCompare } from "@/lib/insights";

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
  const [pages, leads, tests, used, convStats, allMissed, ratings, unhelpful, shopMetrics] = await Promise.all([
    getPages(shop.id),
    getLeads(shop.id),
    listTests(shop.id),
    messagesUsed(shop),
    conversationStats(shop.id),
    unansweredQuestions(shop.id),
    feedbackStats(shop.id),
    unhelpfulAnswers(shop.id),
    getShopMetrics(shop.id),
  ]);
  const totalSalesClicks =
    (shop.setup?.sales_clicks || 0) + (shopMetrics.product_click?.count || 0);
  const totalSalesCarts =
    (shop.setup?.sales_carts || 0) + (shopMetrics.add_to_cart?.count || 0);
  const rated = ratings.helpful + ratings.unhelpful;
  // Questions you have since answered are done: they leave the to-do list.
  const missedRows = allMissed.filter((row) => !answeredByOwner(String(row.content || ""), pages));
  // Missed questions grouped by wording, most asked first: the owner's to-do list.
  const missedGroups = Array.from(
    missedRows
      .reduce((map, row) => {
        const text = String(row.content || "").trim();
        const key = text
          .toLowerCase()
          .replace(/[^\p{L}\p{N} ]/gu, "")
          .replace(/\s+/g, " ");
        if (!key) return map;
        const hit = map.get(key);
        if (hit) hit.count += 1;
        else map.set(key, { text, count: 1 });
        return map;
      }, new Map<string, { text: string; count: number }>())
      .values(),
  ).sort((a, b) => b.count - a.count);
  const recentDays = Array.from({ length: 7 }, (_, i) => daysAgoIso(6 - i));
  const dayMap = new Map(convStats.byDay);
  const sparkCounts = recentDays.map((d) => dayMap.get(d) || 0);
  const sparkMax = Math.max(1, ...sparkCounts);
  const sparkPoints = sparkCounts
    .map((val, idx) => {
      const x = Math.round((idx / 6) * 140);
      const y = Math.round(30 - (val / sparkMax) * 26);
      return `${x},${y}`;
    })
    .join(" ");
  const conversationsThisWeek = sparkCounts.reduce(
    (sum, count) => sum + count,
    0,
  );
  const conversationsLastWeek = Array.from({ length: 7 }, (_, i) => daysAgoIso(13 - i)).reduce(
    (sum, d) => sum + (dayMap.get(d) || 0),
    0,
  );
  const weekTrend = changeLabel({
    thisWeek: conversationsThisWeek,
    lastWeek: conversationsLastWeek,
    change: conversationsThisWeek - conversationsLastWeek,
  });
  const leadsWeek = weekCompare(leads.map((l) => l.created_at));
  // Share of chats with no unanswered question. Count conversations, not messages: one chat can
  // hold several missed questions. Unknown questions without a chat id count as one chat each.
  const missedChats = new Set(
    missedRows.map((row, i) => String(row.conversation_id || `solo-${i}`)),
  ).size;
  const resolutionPct = convStats.total
    ? Math.round((Math.max(0, convStats.total - missedChats) / convStats.total) * 100)
    : null;
  const leadsThisWeek = leadsWeek.thisWeek;
  const host = new URL(shop.site_url).hostname.replace(/^www\./, "");
  const sitePages = pages.filter((p) => !p.url.startsWith("welcly://"));
  const groups = groupPages(sitePages);
  const learned = summarizeLearned(pages, shop.catalog || []);
  const running =
    shop.crawl_status === "running" || shop.crawl_status === "pending";
  // Two pages stating one fact differently. Checked once the read is finished.
  const conflicts = running ? [] : [...findConflicts(pages), ...findPriceMismatches(shop.catalog || [], pages)];
  const steps = setupSteps(shop, pages, tests);
  const cap = messageCapForPlan(shop.plan, shop.plan_status);
  const bot = shop.bot_name || "Mae";

  // Once set up: the one most valuable fix this week, across every report (one-thing.ts).
  const setUp = steps.every((st) => st.done) && !running;
  const [recent, productQa] = setUp
    ? await Promise.all([
        recentShopperQuestions(shop.id, 30).catch(() => []),
        listProductQa(shop.id).catch(() => []),
      ])
    : [[], []];
  const thing = setUp
    ? oneThing({
        slug,
        bot,
        limitReached: used >= cap,
        conflicts,
        lostAnswers: (shop.setup?.answer_changes || []).filter((c) => c.kind === "no-longer-answered").length,
        missed: missedGroups,
        productGaps: productQa
          .filter((q) => q.status !== "hidden" && !q.answer.trim())
          .sort((a, b) => b.asked - a.asked)
          .map((q) => ({ question: q.question, product: q.product_title, asked: q.asked })),
        faqToAdd: faqStatus(pages).toAdd.length,
        notStocked: demandNotStocked(recent, shop.catalog || []),
      })
    : null;
  const moreCount =
    conflicts.length + (shop.setup?.answer_changes?.length ? 1 : 0) + (missedGroups.length ? 1 : 0);

  // Once setup is done, the numbers owners check daily lead Home; while setting up, the next
  // step leads and the numbers sit lower.
  const allDone = steps.every((st) => st.done);
  // A brand-new chatbot has no chats yet: rows of zeros make it look dead, so the numbers wait
  // for the first chat, email or message.
  const hasActivity = convStats.total > 0 || leads.length > 0 || used > 0;
  const statsRow = (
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
        <p className="studio-stat">
          {leads.length}
          <span> {leadsWeek.thisWeek} this week</span>
        </p>
      </div>
      <div>
        <p className="small muted">Shopper ratings</p>
        <p className="studio-stat">
          {rated ? `${Math.round((ratings.helpful / rated) * 100)}%` : "–"}
          <span> {rated ? `helpful (${ratings.helpful} up, ${ratings.unhelpful} down)` : "no ratings yet"}</span>
        </p>
      </div>
      <div>
        <p className="small muted">Pages read</p>
        <p className="studio-stat">
          {sitePages.length}
          <span>
            {" "}
            {learned.productsCount}{" "}
            {learned.productsCount === 1 ? "product" : "products"},{" "}
            {groups.policies.length}{" "}
            {groups.policies.length === 1 ? "policy page" : "policy pages"}
          </span>
        </p>
      </div>
    </section>
  );

  const trust = shop.setup?.trust_report;
  // Shop questions the self-test couldn't answer, minus the ones the owner has answered since.
  const selfTestMissed = (trust?.missed || []).filter((q) => !answeredByOwner(q, pages));
  const runs = shop.setup?.test_runs || [];
  const lastRun = runs[runs.length - 1];
  const streak = testStreak(runs);
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <DashboardShell
      shop={shop}
      active=""
      badges={{ unanswered: missedRows.length, leads: leads.length }}
    >
      <header className="studio-page-head">
        <h1>{shop.name}</h1>
        {shop.paused || running ? (
          <p className="studio-status">
            <span className="status-dot" aria-hidden="true" />
            {shop.paused
              ? `${bot} is paused and only taking emails. Turn it back on in Settings.`
              : `${bot} is still reading your site.`}
          </p>
        ) : null}
        <p className="muted">
          {bot} answers only from {host}. Try it in the live preview.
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

      {!running ? (
        <NextStep
          steps={steps}
          customize={
            <QuickSetup
              slug={slug}
              botName={shop.bot_name || "Mae"}
              tone={shop.tone || "friendly"}
              leadsOn={shop.leads_enabled !== false}
            />
          }
        />
      ) : null}
      {setUp ? <OneThingCard thing={thing} bot={bot} /> : null}
      {allDone && hasActivity ? statsRow : null}

      {!steps.every((st) => st.done) && !running ? (
        <FirstAnswers tests={tests} host={host} bot={bot} slug={slug} />
      ) : null}

      {setUp ? (
        moreCount ? (
          <details className="next-step-all studio-more">
            <summary>Everything else to look at ({moreCount})</summary>
            <AnswerChangesCard
              changes={shop.setup?.answer_changes || []}
              at={shop.setup?.answer_changes_at}
              slug={slug}
            />
            <ConflictsCard conflicts={conflicts} slug={slug} />
            <NeedsYou
              slug={slug}
              bot={bot}
              missed={missedGroups.slice(0, 12).map((g) => ({ text: g.text, count: g.count }))}
            />
          </details>
        ) : null
      ) : (
        <>
          <AnswerChangesCard
            changes={shop.setup?.answer_changes || []}
            at={shop.setup?.answer_changes_at}
            slug={slug}
          />
          <ConflictsCard conflicts={conflicts} slug={slug} />
          {missedGroups.length ? (
            <NeedsYou
              slug={slug}
              bot={bot}
              missed={missedGroups.slice(0, 12).map((g) => ({ text: g.text, count: g.count }))}
            />
          ) : null}
        </>
      )}


      {used >= cap ? (
        <section
          className="studio-card"
          role="status"
          aria-label="Monthly message limit reached"
        >
          <h2>Monthly message limit reached</h2>
          <p className="small muted">
            {bot} has switched to search-only mode (verified quotes from your
            pages and email capture) so it stays live for visitors until the
            limit resets next month.
          </p>
        </section>
      ) : null}

      {trust || runs.length || unhelpful.length ? (
        <section className="studio-card answer-health" aria-labelledby="health-title">
          <h2 id="health-title">Answer health</h2>
          <ul className="health-rows">
            {trust ? (
              <li className={trust.made_up ? "is-warn" : "is-ok"}>
                <HealthIcon ok={!trust.made_up} />
                <div>
                  <p>
                    <strong>
                      {trust.known_passed + trust.unknown_passed} of {trust.total} right
                    </strong>
                    , <strong>{trust.made_up}</strong> made up.
                  </p>
                  <p className="small muted">
                    {trust.known_passed} of {trust.known_total} answered from your pages, and{" "}
                    {trust.unknown_passed} of {trust.unknown_total} questions your pages don&apos;t cover honestly
                    declined. Checked on {day(trust.ran_at)}.
                  </p>
                </div>
              </li>
            ) : null}
            {runs.length ? (
              <li className={streak ? "is-ok" : "is-warn"}>
                <HealthIcon ok={Boolean(streak)} />
                <div>
                  <p>
                    {streak
                      ? streak.runs === 1
                        ? "Your answer tests all passed in the last run."
                        : `Your answer tests have all passed in the last ${streak.runs} runs.`
                      : `${lastRun.total - lastRun.passed} of ${lastRun.total} answer tests failed in the last run.`}
                  </p>
                  <Link className="text-link small" href={`/dashboard/${slug}/tests`}>
                    {streak ? "See tests" : "Fix the failing tests"}
                    <Arrow />
                  </Link>
                </div>
              </li>
            ) : null}
            {unhelpful.length ? (
              <li className="is-warn">
                <HealthIcon ok={false} />
                <div>
                  <p>
                    Shoppers marked {unhelpful.length === 1 ? "one answer" : `${unhelpful.length} answers`} not
                    helpful. Open one to see the question, then teach the right answer.
                  </p>
                  <ul className="unhelpful-list">
                    {unhelpful.map((u, i) => (
                      <li key={i}>
                        {u.conversation_id ? (
                          <Link href={`/dashboard/${slug}/conversations/${u.conversation_id}`}>
                            {u.answer.length > 160 ? `${u.answer.slice(0, 158)}…` : u.answer}
                          </Link>
                        ) : (
                          <span>{u.answer.length > 160 ? `${u.answer.slice(0, 158)}…` : u.answer}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            ) : null}
          </ul>
        </section>
      ) : null}


      {selfTestMissed.length ? (
        <NeedsYou
          slug={slug}
          bot={bot}
          title={`${selfTestMissed.length === 1 ? "1 question" : `${selfTestMissed.length} questions`} ${bot} couldn't answer`}
          note="from the self-test"
          missed={selfTestMissed.map((text) => ({ text, count: 0 }))}
        />
      ) : null}

      {hasActivity ? (
      <>
      <section className="studio-card" aria-label="This week's insights">
        <div className="studio-card-head">
          <h2>This week&apos;s insights</h2>
          <Link className="text-link" href={`/dashboard/${slug}/conversations`}>
            All conversations
            <Arrow />
          </Link>
        </div>
        <div className="insights-grid">
          <div className="insights-metric">
            <p className="small muted">7-day conversations</p>
            <p className="insights-number">{conversationsThisWeek}</p>
            {weekTrend ? <p className="small muted">{weekTrend}</p> : null}
            {conversationsThisWeek > 0 ? (
            <svg
              className="sparkline"
              viewBox="0 0 140 34"
              width="140"
              height="34"
              aria-label="Conversation activity over the last 7 days"
            >
              <polyline
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={sparkPoints}
              />
            </svg>
            ) : null}
          </div>
          <div className="insights-metric">
            <p className="small muted">Chats fully answered, all time</p>
            <p className="insights-number">
              {resolutionPct !== null ? `${resolutionPct}%` : "—"}
            </p>
            <p className="small muted">
              {missedRows.length}{" "}
              {missedRows.length === 1 ? "question" : "questions"} to answer,{" "}
              {leadsThisWeek} {leadsThisWeek === 1 ? "lead" : "leads"} this week
            </p>
          </div>
          <div className="insights-metric">
            <p className="small muted">
              {(shop.setup?.chat_orders || 0) > 0 ? "Sales after chatting" : "Add to cart from chat"}
            </p>
            <p className="insights-number">
              {(shop.setup?.chat_orders || 0) > 0
                ? formatRevenue(shop.setup?.chat_revenue_cents || 0, shop.setup?.sales_currency || "$")
                : `${totalSalesCarts}`}
            </p>
            <p className="small muted">
              {(shop.setup?.chat_orders || 0) > 0
                ? `${shop.setup?.chat_orders} ${shop.setup?.chat_orders === 1 ? "order" : "orders"} from shoppers who chatted, `
                : ""}
              {totalSalesClicks} product clicks
            </p>
            {(() => {
              // "Pays for itself": sales after chatting in the last 30 days against the plan price.
              // Compared only in dollars; other currencies show both figures side by side.
              const month = lastMonthSales(shop.setup);
              const price = PLAN_LIMITS[shop.plan || "draft"]?.priceUsd || 0;
              if (!month.orders || !price) return null;
              const cur = shop.setup?.sales_currency || "$";
              const times = month.cents / 100 / price;
              return (
                <p className="small roi-line">
                  {cur === "$" || cur === "US$"
                    ? times >= 1
                      ? `Last 30 days: ${formatRevenue(month.cents, cur)} in sales after chatting, ${times >= 10 ? Math.round(times) : times.toFixed(1)}× what Welcly costs you.`
                      : `Last 30 days: ${formatRevenue(month.cents, cur)} in sales after chatting. Your plan is $${price} a month.`
                    : `Last 30 days: ${formatRevenue(month.cents, cur)} in sales after chatting. Your plan is $${price} a month.`}
                </p>
              );
            })()}
          </div>
        </div>
        {(() => {
          const combinedOffer = offerStatsSummary({
            ...shop.setup,
            offer_shown:
              (shop.setup?.offer_shown || 0) +
              (shopMetrics.offer_shown?.count || 0),
            offer_clicked:
              (shop.setup?.offer_clicked || 0) +
              (shopMetrics.offer_clicked?.count || 0),
            offer_copied:
              (shop.setup?.offer_copied || 0) +
              (shopMetrics.offer_copied?.count || 0),
          });
          return combinedOffer ? (
            <p className="small muted">Leaving offer: {combinedOffer}</p>
          ) : null;
        })()}
        {convStats.top.length ? (
          <ul className="studio-leads">
            {convStats.top.slice(0, 4).map((item) => (
              <li key={item.question}>
                <span>{item.question}</span>
                <span className="small muted">
                  {item.count} {item.count === 1 ? "time" : "times"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">
            Top visitor questions will appear here once shoppers start chatting.
          </p>
        )}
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
      </>
      ) : allDone ? (
        <section className="studio-card" aria-label="Your numbers">
          <h2>No chats yet</h2>
          <p className="small muted">
            {bot} is ready. Conversations, emails and sales show up here after the first shopper asks something.
          </p>
        </section>
      ) : null}
    </DashboardShell>
  );
}
