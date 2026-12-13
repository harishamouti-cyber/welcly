import { failure, HttpError } from "@/lib/security";
import { botName, type SetupState, type SourcePage } from "@/lib/types";
import { claimCron, releaseCron } from "@/lib/cron-lock";
import { adminDb } from "@/lib/supabase";
import { hasDatabase, appUrl } from "@/lib/config";
import { attributedSince, formatRevenue } from "@/lib/revenue";
import { quietWeekReport, weeklyReport } from "@/lib/weekly-report";
import { demandNotStocked } from "@/lib/demand";
import { answerProbe, faqStatus } from "@/lib/faq";
import type { CatalogItem } from "@/lib/types";
import { groupQuestions } from "@/lib/group-questions";
import { ownerQas, questionSimilarity } from "@/lib/owner-answers";
import { emailConfigured, sendEmail } from "@/lib/email";

export const runtime = "nodejs";
export const maxDuration = 60;

const REPORT_CONCURRENCY = 8;

function weekBucket(now = new Date()) {
  const d = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(
    ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

async function countSince(
  table: "leads" | "bookings" | "messages",
  shopId: string,
  since: string,
  extra?: { role?: string; unknown?: boolean },
) {
  let query = adminDb()
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("shop_id", shopId)
    .gte("created_at", since);
  if (extra?.role) query = query.eq("role", extra.role);
  if (extra?.unknown != null) query = query.eq("unknown", extra.unknown);
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return count || 0;
}

/**
 * Fetches ONLY owner-authored knowledge pages (url LIKE 'welcly://%'),
 * avoiding downloading 300+ crawled HTML pages just to filter answered gaps.
 */
async function getOwnerPagesOnly(shopId: string): Promise<SourcePage[]> {
  const { data, error } = await adminDb()
    .from("pages")
    .select("id,shop_id,url,title,text,fetched_at")
    .eq("shop_id", shopId)
    .like("url", "welcly://%")
    .limit(200);
  if (error) return [];
  return (data as SourcePage[]) || [];
}

/** Filters unanswered messages against pre-parsed owner Q&As ONCE (O(M+K) instead of O(M*N)). */
function filterStillMissing<T extends { content: unknown }>(
  rows: T[],
  ownerPages: SourcePage[],
): T[] {
  const qas = ownerQas(ownerPages);
  if (!qas.length) return rows;
  return rows.filter((r) => {
    const q = String(r.content || "");
    return !qas.some((qa) => {
      const sim = questionSimilarity(q, qa.question);
      return sim.same || sim.score >= 0.6;
    });
  });
}

/**
 * How many of the owner's answers are not on their website yet. Checks the stored site text in
 * the database (a few small queries) instead of downloading every page; any whitespace between
 * words matches, since page text keeps the site's line breaks.
 */
async function faqReadyCount(shopId: string, ownerPages: SourcePage[]) {
  let ready = 0;
  for (const item of faqStatus(ownerPages).toAdd.slice(0, 15)) {
    const probe = answerProbe(item.answer);
    if (!probe) {
      ready++;
      continue;
    }
    const pattern = `%${probe.replace(/[\\%_]/g, (c) => `\\${c}`).split(" ").join("%")}%`;
    const { count, error } = await adminDb()
      .from("pages")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shopId)
      .not("url", "like", "welcly://%")
      .ilike("text", pattern);
    if (!error && !count) ready++;
  }
  return ready;
}

type ShopRow = {
  id: string;
  slug: string;
  name: string;
  notify_email: string | null;
  bot_name: string | null;
  setup: unknown;
  catalog: CatalogItem[] | null;
};

async function processShopReport(
  shop: ShopRow,
  since: string,
  sinceMs: number,
  bucket: string,
): Promise<boolean> {
  if (!shop.notify_email) return false;
  const [questions, missed, leads, bookings] = await Promise.all([
    countSince("messages", shop.id, since, { role: "user" }),
    countSince("messages", shop.id, since, { role: "user", unknown: true }),
    countSince("leads", shop.id, since),
    countSince("bookings", shop.id, since),
  ]);
  if (!questions && !leads && !bookings) return quietWeek(shop);
  const job = `report:${shop.id}`;
  const claimed = await claimCron(job, bucket);
  if (!claimed) return false;

  const [{ data: asked }, { data: unanswered }, { count: handoffs }, ownerPages] =
    await Promise.all([
      adminDb()
        .from("messages")
        .select("id,content,created_at,conversation_id")
        .eq("shop_id", shop.id)
        .eq("role", "user")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(300),
      adminDb()
        .from("messages")
        .select("id,content,created_at")
        .eq("shop_id", shop.id)
        .eq("role", "user")
        .eq("unknown", true)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(200),
      adminDb()
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("shop_id", shop.id)
        .eq("kind", "handoff")
        .gte("created_at", since),
      getOwnerPagesOnly(shop.id),
    ]);

  const stillMissing = filterStillMissing(unanswered || [], ownerPages);
  const faqReady = await faqReadyCount(shop.id, ownerPages).catch(() => 0);
  const top = (
    rows: { id: unknown; content: unknown; created_at: unknown }[] | null,
  ) =>
    groupQuestions(
      (rows || [])
        .map((r) => ({
          id: String(r.id),
          content: String(r.content || "").trim(),
          created_at: String(r.created_at),
        }))
        .filter((r) => r.content.length >= 4),
    ).map((g) => ({ question: g.question.slice(0, 140), count: g.count }));

  const setup = (shop.setup || {}) as SetupState;
  const sales = attributedSince(setup, sinceMs);
  const report = weeklyReport({
    shopName: shop.name,
    botName: botName(shop),
    dashboardUrl: `${appUrl}/dashboard/${shop.slug}`,
    questions,
    missed,
    openMissed: stillMissing.length,
    leads,
    bookings,
    handoffs: handoffs || 0,
    topQuestions: top(asked),
    topMissed: top(stillMissing),
    faqReady,
    notStocked: demandNotStocked(
      (asked || []).map((r) => ({ content: String(r.content || ""), conversation_id: r.conversation_id ? String(r.conversation_id) : null })),
      shop.catalog || [],
      5,
    ),
    sales: sales.orders
      ? {
          orders: sales.orders,
          revenue: formatRevenue(sales.cents, setup.sales_currency || "$"),
        }
      : null,
  });
  if (!report) {
    await releaseCron(job, bucket);
    return false;
  }

  if (!(await sendReport(shop.notify_email, report, `report-${shop.id}-${bucket}`))) {
    await releaseCron(job, bucket);
    return false;
  }
  return true;
}

async function sendReport(to: string, report: { subject: string; text: string; html: string }, idempotencyKey: string) {
  const replyTo = (process.env.SUPPORT_EMAIL || process.env.EMAIL_FROM || "").trim();
  const res = await sendEmail(
    { to, replyTo: replyTo || null, subject: report.subject, text: report.text, html: report.html, idempotencyKey },
    { kind: "monday_report" },
  );
  return res.ok;
}

/**
 * Nobody chatted this week: no report, unless answers the owner wrote are still waiting to go on
 * their website. Then one short reminder, at most once a calendar month.
 */
async function quietWeek(shop: ShopRow): Promise<boolean> {
  if (!shop.notify_email) return false;
  const faqReady = await faqReadyCount(shop.id, await getOwnerPagesOnly(shop.id)).catch(() => 0);
  if (!faqReady) return false;
  const job = `report-quiet:${shop.id}`;
  const month = new Date().toISOString().slice(0, 7);
  if (!(await claimCron(job, month))) return false;
  const report = quietWeekReport({ shopName: shop.name, dashboardUrl: `${appUrl}/dashboard/${shop.slug}`, faqReady });
  if (!(await sendReport(shop.notify_email, report, `report-quiet-${shop.id}-${month}`))) {
    await releaseCron(job, month);
    return false;
  }
  return true;
}

/**
 * Monday "Website Gap Detective" email: questions answered, time saved, leads, top site gaps,
 * and sales from chat — routed to MailerSend first (zero daily cap) with Brevo failover.
 */
export async function GET(req: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    const auth = req.headers.get("authorization") || "";
    if (!secret || auth !== `Bearer ${secret}`)
      throw new HttpError(401, "Unauthorized");
    if (!hasDatabase || !emailConfigured())
      return Response.json({ ok: true, sent: 0, note: "email not configured" });
    const sinceMs = Date.now() - 7 * 86400000;
    const since = new Date(sinceMs).toISOString();
    const bucket = weekBucket();
    let sent = 0;

    for (let from = 0; from < 2000; from += 40) {
      const { data, error } = await adminDb()
        .from("shops")
        .select("id,slug,name,notify_email,bot_name,setup,catalog")
        .not("notify_email", "is", null)
        .order("created_at")
        .range(from, from + 39);
      if (error) throw new Error(error.message);
      if (!data?.length) break;

      const shops = data as ShopRow[];
      for (let i = 0; i < shops.length; i += REPORT_CONCURRENCY) {
        const batch = shops.slice(i, i + REPORT_CONCURRENCY);
        const results = await Promise.all(
          batch.map((shop) =>
            processShopReport(shop, since, sinceMs, bucket).catch((err) => {
              console.error("Welcly weekly report failed for", shop.slug, err);
              return false;
            }),
          ),
        );
        for (const ok of results) if (ok) sent++;
      }
      if (data.length < 40) break;
    }
    return Response.json({ ok: true, sent });
  } catch (error) {
    return failure(error);
  }
}
