import type { SetupState, Shop, SourcePage } from "./types";
import type { AnswerTest } from "./answer-tests";
import { getPages, getShop, updateShop } from "./store";
import { starterQuestions } from "./page-kinds";
import { fetchPublicWithUrl } from "./crawler";

/** Merges new setup facts into the shop. Writes only when something is new. */
export async function markSetup(shop: Shop, patch: SetupState) {
  // Merge into the settings as they are now, not as the caller loaded them: a cached or
  // long-running caller (chat, the daily re-read) must never write back an older copy.
  const fresh = await getShop(shop.slug).catch(() => null);
  const current = (fresh && fresh.id === shop.id ? fresh.setup : shop.setup) || {};
  const next: SetupState = { ...current };
  let changed = false;
  for (const [key, value] of Object.entries(patch) as [keyof SetupState, unknown][]) {
    if (value !== undefined && JSON.stringify(current[key]) !== JSON.stringify(value)) {
      (next as Record<string, unknown>)[key] = value;
      changed = true;
    }
  }
  if (!changed) return current;
  await updateShop(shop.id, { setup: next });
  shop.setup = next;
  return next;
}

/** True when the page HTML loads this chatbot's widget script. */
export function htmlHasWidget(html: string, slug: string) {
  const escaped = slug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tag = new RegExp(`<script[^>]*data-(?:chatbot|shop)=["']${escaped}["'][^>]*>`, "i");
  const match = html.match(tag)?.[0] || "";
  return /embed\.js/i.test(match);
}

/**
 * Fetches the shop's home page (same host only, public addresses only, 10 s timeout) and
 * looks for the widget script. Widgets added by a tag manager only show up once a visitor's
 * browser loads them, which the embed route records separately.
 */
export async function checkInstall(shop: Shop) {
  const site = new URL(shop.site_url);
  try {
    const { body } = await fetchPublicWithUrl(site, site.hostname, 0, "text/html", true);
    return { found: htmlHasWidget(body, shop.slug), host: site.hostname, reachable: true };
  } catch {
    return { found: false, host: site.hostname, reachable: false };
  }
}

export type SetupStep = {
  id: "read" | "test" | "customize" | "install" | "claim";
  title: string;
  detail: string;
  done: boolean;
  href: string;
  action: string;
};

export function setupSteps(
  shop: Shop,
  pages: SourcePage[],
  tests: AnswerTest[],
): SetupStep[] {
  const base = `/dashboard/${shop.slug}`;
  const setup = shop.setup || {};
  pages = pages.filter((p) => !p.url.startsWith("welcly://"));
  const running = shop.crawl_status === "running" || shop.crawl_status === "pending";
  const ran = tests.filter((t) => t.last_status);
  const passed = ran.filter((t) => t.last_status === "pass").length;
  return [
    {
      id: "read",
      title: running ? "Reading your website" : "Read your website",
      detail: pages.length
        ? `${pages.length} public ${pages.length === 1 ? "page" : "pages"} read${running ? " so far" : ""}.`
        : "No pages yet.",
      done: pages.length > 0 && !running,
      href: `${base}/knowledge`,
      action: "Check the pages",
    },
    {
      id: "test",
      title: "Check the answers",
      detail: ran.length
        ? `${passed} of ${ran.length} answer tests pass.`
        : "Run the answer tests to see what visitors will get.",
      done: ran.length > 0 && passed === ran.length,
      href: `${base}/tests`,
      action: ran.length ? "Open the tests" : "Run the tests",
    },
    {
      id: "customize",
      title: "Make it look like your shop",
      detail: setup.customized_at
        ? "Name, colour and welcome message saved."
        : "Pick the name, colour and first message.",
      done: Boolean(setup.customized_at),
      href: `${base}/settings`,
      action: "Open appearance",
    },
    {
      id: "install",
      title: "Put it on your site",
      detail: setup.widget_seen_at
        ? `Live on ${setup.widget_seen_host || new URL(shop.site_url).hostname}.`
        : "Paste one line into your site, then check it here.",
      done: Boolean(setup.widget_seen_at),
      href: `${base}/embed`,
      action: "Install steps",
    },
    {
      id: "claim",
      title: "Keep it",
      detail: shop.owner_id
        ? "Saved to your account."
        : "This is a draft. Save it with your email so it isn’t lost.",
      done: Boolean(shop.owner_id),
      href: `/login?next=${encodeURIComponent(base)}`,
      action: "Save with email",
    },
  ];
}

/** After the first full read: starter questions and a few answer tests, so neither starts empty. */
export async function prepareFirstRun(shop: Shop) {
  const pages = await getPages(shop.id);
  if (!pages.length) return;
  const questions = starterQuestions(pages);
  if (!shop.starter_questions?.length && questions.length)
    await updateShop(shop.id, { starter_questions: questions });
  const { addTest, listTests } = await import("./answer-tests");
  if ((await listTests(shop.id)).length) return;
  for (const question of questions.slice(0, 3))
    await addTest({ shopId: shop.id, question, expect: "", expectUnknown: false });
  // One question no shop page answers, so the "I don't know" path is tested from day one.
  await addTest({ shopId: shop.id, question: "Do you sell plane tickets?", expect: "", expectUnknown: true });
  // Run the automatic Trust report so the owner sees grounded proof before installing.
  const { runTrustCheck } = await import("./trust-report");
  const report = await runTrustCheck(shop, pages);
  await markSetup(shop, { trust_report: report });
}

