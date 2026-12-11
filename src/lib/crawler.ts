import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { randomUUID } from "node:crypto";
import { Agent, fetch as secureFetch } from "undici";
import * as cheerio from "cheerio";
import type { SourcePage } from "./types";

const denied = new BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  denied.addSubnet(ip, bits, "ipv4");
for (const [ip, bits] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
] as const)
  denied.addSubnet(ip, bits, "ipv6");

export function isPublicAddress(address: string) {
  const family = isIP(address);
  if (family === 4) return !denied.check(address, "ipv4");
  if (family === 6)
    return /^[23][0-9a-f]{3}:/i.test(address) && !denied.check(address, "ipv6");
  return false;
}

export function sameSiteHost(a: string, b: string) {
  const strip = (h: string) =>
    h
      .toLowerCase()
      .replace(/^(www|us|uk|eu|row|int|ca|au|global|shop|store)\./, "");
  return a.toLowerCase() === b.toLowerCase() || strip(a) === strip(b);
}

export function normalizeSite(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.includes("://") ? input : `https://${input}`);
  } catch {
    throw new Error("Please enter a website like https://your-shop.com.");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    (url.port && !["80", "443"].includes(url.port))
  )
    throw new Error(
      "Please use a public http or https website without a login or custom port.",
    );
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    (!host.includes(".") && !isIP(host)) ||
    (isIP(host) && !isPublicAddress(host))
  )
    throw new Error(
      "Please use a public shop website. Private addresses cannot be read.",
    );
  url.hash = "";
  url.search = "";
  return url;
}

const INFO_PAGE =
  /about|our-story|story|mission|contact|shipping|delivery|returns|refund|exchange|faq|hours|polic|visit|question|help|customer-service|customer-care|support|locations|stores|store-locator|ingredients|materials|sustainab|size-guide|sizing|care-guide|warranty|guarantee/i;
const LEGAL_NOISE =
  /privacy|cookie|terms-of|terms-and|\bterms\b|accessibility|ccpa|gdpr|do-not-sell|california-privacy|imprint|legal-notice|intellectual-property|modern-slavery|affiliate|careers|jobs|press|investor|wholesale/i;
const BLOCKED_PATH =
  /admin|account|login|signin|sign-in|register|cart|checkout|wp-admin|wp-login|wishlist|gift-card-balance/i;
const COLLECTION_PATH =
  /\/(collections|category|categories|c|department|browse)\/[^/]+\/?$/i;
const PRODUCT_PATH = /\/(products|product|p|item|items|pd)\/[^/]+\/?$/i;
const FALLBACK_PATHS = [
  "/policies/shipping-policy",
  "/policies/refund-policy",
  "/pages/shipping",
  "/pages/returns",
  "/pages/faq",
  "/pages/faqs",
  "/pages/about",
  "/pages/about-us",
  "/pages/contact",
  "/about",
  "/contact",
  "/faq",
  "/shipping",
  "/returns",
];

export function shopNameFrom(siteName: string) {
  const name = siteName
    .split(/\s[|–—•·]\s/)[0]
    ?.trim()
    .slice(0, 80);
  return name || "Shop";
}

function sameHost(home: URL, href: string) {
  try {
    const u = new URL(href, home);
    u.hash = "";
    u.search = "";
    if (
      !sameSiteHost(u.hostname, home.hostname) ||
      !["http:", "https:"].includes(u.protocol) ||
      u.username ||
      u.password ||
      BLOCKED_PATH.test(u.pathname) ||
      u.href === home.href
    )
      return null;
    if (u.hostname !== home.hostname) u.hostname = home.hostname;
    return u;
  } catch {
    return null;
  }
}

export function selectInfoPages(
  home: URL,
  links: { href: string; text: string }[],
) {
  const found: string[] = [];
  for (const link of links) {
    const u = sameHost(home, link.href);
    if (!u) continue;
    const label = `${u.pathname} ${link.text}`.slice(0, 240);
    if (
      INFO_PAGE.test(label) &&
      !LEGAL_NOISE.test(label) &&
      !COLLECTION_PATH.test(u.pathname) &&
      !PRODUCT_PATH.test(u.pathname) &&
      !found.includes(u.href)
    ) {
      found.push(u.href);
      if (found.length >= 6) break;
    }
  }
  return found;
}

export function selectShopPages(
  home: URL,
  links: { href: string; text: string }[],
) {
  const collections: string[] = [];
  const products: string[] = [];
  for (const link of links) {
    const u = sameHost(home, link.href);
    if (!u) continue;
    if (COLLECTION_PATH.test(u.pathname) && !collections.includes(u.href))
      collections.push(u.href);
    if (PRODUCT_PATH.test(u.pathname) && !products.includes(u.href))
      products.push(u.href);
  }
  return [
    ...selectInfoPages(home, links),
    ...collections.slice(0, 3),
    ...products.slice(0, 3),
  ].slice(0, 10);
}

function cleanText(raw: string) {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#39;|&rsquo;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function extractJsonLd($: cheerio.CheerioAPI): string[] {
  const lines: string[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).html();
    if (!raw || raw.length > 200_000) return;
    try {
      const parsed = JSON.parse(raw);
      const visit = (node: unknown) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          for (const item of node) visit(item);
          return;
        }
        const obj = node as Record<string, unknown>;
        if (Array.isArray(obj["@graph"])) visit(obj["@graph"]);
        const type = String(obj["@type"] || "");
        if (/FAQPage/i.test(type) && Array.isArray(obj.mainEntity))
          visit(obj.mainEntity);
        if (/Question/i.test(type)) {
          const q = cleanText(String(obj.name || ""));
          const ansObj = obj.acceptedAnswer as Record<string, unknown> | undefined;
          const a = cleanText(String(ansObj?.text || ""));
          if (q && a) lines.push(`${q.replace(/\?*$/, "?")} ${a}`);
        }
        if (/^(Product|ProductGroup)$/i.test(type) && obj.name) {
          const name = cleanText(String(obj.name));
          const desc = cleanText(String(obj.description || ""))
            .replace(/\.\s+/g, "; ")
            .slice(0, 220);
          const category = cleanText(String(obj.category || ""));
          const offers = Array.isArray(obj.offers)
            ? (obj.offers[0] as Record<string, unknown> | undefined)
            : (obj.offers as Record<string, unknown> | undefined);
          const price = cleanText(
            String(offers?.price || offers?.lowPrice || ""),
          );
          const currency = cleanText(String(offers?.priceCurrency || ""));
          const detail = [
            name,
            category ? `type ${category}` : "",
            price ? `price ${currency ? `${currency} ` : ""}${price}` : "",
            desc,
          ]
            .filter(Boolean)
            .join(", ");
          if (detail.length > 10) lines.push(`Product: ${detail}.`);
        }
      };
      visit(parsed);
    } catch {
      /* Ignore malformed structured data blocks. */
    }
  });
  return lines;
}

const PRICE = /(?:[$£€¥₹]|Rs\.?|PKR|USD|EUR|GBP|AED|CAD|AUD)\s?\d|\d(?:[.,]\d{1,2})?\s?(?:€|zł|kr|lei|Kč|₺|SAR|AED)(?!\w)/i;

function cellText($: cheerio.CheerioAPI, el: Parameters<cheerio.CheerioAPI>[0]) {
  return $(el).text().replace(/\s+/g, " ").trim();
}

/** One readable line per table row, labelled with its column headings and the table's title. */
export function tableLines($: cheerio.CheerioAPI, root: ReturnType<cheerio.CheerioAPI>) {
  const out: string[] = [];
  root.find("table").each((_, table) => {
    // Layout tables (whole paragraphs or other tables inside cells) are read as normal text.
    if ($(table).find("table,p,ul,ol,div,h1,h2,h3,h4").length) return;
    // Long cells usually mean layout, unless the table has a heading row: then it is a data table
    // (a comparison table, say) and every cell must keep its column name.
    const headed =
      $(table).find("thead th, thead td").length > 0 ||
      $(table).find("tr").first().children("th").length >= 2;
    if (!headed && $(table).find("td,th").toArray().some((c) => cellText($, c).length > 160)) return;
    const rows = $(table)
      .find("tr")
      .toArray()
      .map((tr) => $(tr).children("th,td").toArray().map((c) => cellText($, c)))
      .filter((r) => r.some(Boolean));
    if (!rows.length) return;
    const firstTr = $(table).find("tr").first();
    const hasHead =
      $(table).find("thead th, thead td").length > 0 ||
      (firstTr.children("th").length > 0 && firstTr.children("td").length === 0);
    const head = hasHead ? rows[0] : null;
    const body = hasHead ? rows.slice(1) : rows;
    const caption =
      cellText($, $(table).find("caption").first()) ||
      $(table).prevAll("h1,h2,h3,h4,h5,p,strong").first().text().replace(/\s+/g, " ").trim().slice(0, 80);
    const label = caption && caption.length < 80 ? `${caption.replace(/[:.]$/, "")}: ` : "";
    const before = out.length;
    for (const row of body.slice(0, 120)) {
      if (!row.some(Boolean)) continue;
      let line: string;
      if (head && head.length >= 2) {
        const [first, ...rest] = row;
        const firstName = head[0];
        const pairs = rest
          .map((v, i) => (v ? `${head[i + 1] || ""} ${v}`.trim() : ""))
          .filter(Boolean);
        line = `${firstName ? `${firstName} ` : ""}${first}${pairs.length ? `: ${pairs.join("; ")}` : ""}`;
      } else if (row.length === 2) {
        line = `${row[0]}: ${row[1]}`;
      } else {
        line = row.filter(Boolean).join(" | ");
      }
      line = `${label}${line}`.replace(/\s+/g, " ").trim();
      if (line.length > 3 && line.length < 1600) out.push(line);
    }
    // Mark it, so the general reader below does not read the same cells again one by one.
    if (out.length > before) $(table).attr("data-welcly-read", "1");
  });
  return out;
}

/** "$ 79" and "£ 3.40" (symbol and number in separate tags) written as "$79", "£3.40". */
function joinCurrency(text: string) {
  return text.replace(/([$£€¥₹])\s+(\d)/g, "$1$2");
}

/** Text of an element with every tag's text joined by spaces ("Latte" + "£3.20" = "Latte £3.20"). */
function spacedText($: cheerio.CheerioAPI, el: Parameters<cheerio.CheerioAPI>[0]) {
  return joinCurrency(
    $(el)
      .find("*")
      .addBack()
      .contents()
      .toArray()
      .filter((n) => n.type === "text")
      .map((n) => $(n).text())
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

/**
 * Prices with what they belong to: the smallest block holding a price ("Growth $79 A month,
 * for busy stores…", "Flat white £3.40"), even when the symbol, the number and the name sit in
 * separate tags. Tables are left to tableLines.
 */
export function priceLines($: cheerio.CheerioAPI, root: ReturnType<cheerio.CheerioAPI>) {
  const out: string[] = [];
  const hasPrice = (t: string) => PRICE.test(t);
  root.find("li,div,article,section,p,dd,span").each((_, el) => {
    if ($(el).parents("table").length) return;
    const t = spacedText($, el);
    if (t.length < 3 || t.length > 260 || !hasPrice(t)) return;
    // Only the smallest such block: none of its children holds a price on its own.
    const childWithPrice = $(el)
      .children()
      .toArray()
      .some((c) => hasPrice(spacedText($, c)));
    if (childWithPrice) return;
    // A bare price ("$79") needs its label: use the parent block instead when it is still short.
    if (/^[^\p{L}]*$/u.test(t)) {
      const parent = spacedText($, $(el).parent()[0]);
      if (parent.length <= 260) out.push(parent);
      return;
    }
    out.push(t);
  });
  return [...new Set(out)].slice(0, 300);
}

/** Cloudflare hides emails as hex in data-cfemail: the first byte is the key, XOR the rest. */
export function decodeCfEmail(hex: string) {
  if (!/^[0-9a-f]{4,}$/i.test(hex) || hex.length % 2) return "";
  const key = parseInt(hex.slice(0, 2), 16);
  let out = "";
  for (let i = 2; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out) ? out : "";
}

export function extractPage(html: string, url: string) {
  const $ = cheerio.load(html);
  // "[email protected]" is Cloudflare's placeholder: put the real address back so a shopper
  // asking how to reach the shop gets it.
  $("[data-cfemail]").each((_, el) => {
    const email = decodeCfEmail($(el).attr("data-cfemail") || "");
    if (email) $(el).replaceWith(email);
  });
  $('a[href*="/cdn-cgi/l/email-protection#"]').each((_, el) => {
    const email = decodeCfEmail(($(el).attr("href") || "").split("#")[1] || "");
    if (email) $(el).attr("href", `mailto:${email}`).text($(el).text().includes("[email") ? email : $(el).text());
  });
  const documentTitle = $("title").first().text().replace(/\s+/g, " ").trim();
  const siteName = (
    $('meta[property="og:site_name"]').attr("content") ||
    documentTitle ||
    new URL(url).hostname
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  const metaDesc = cleanText(
    $('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content") ||
      "",
  );
  const heading = ($("main h1").first().text() || $("h1").first().text())
    .replace(/\.css-[a-z0-9_-]+\{[^}]*\}/gi, " ")
    .replace(/\.css-[a-z0-9_-]+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Collect links before chrome is removed. Shop menus usually live in header, nav, or footer.
  const links = $("a[href]")
    .map((_, el) => ({
      href: $(el).attr("href") || "",
      text: (
        $(el).text() ||
        $(el).attr("aria-label") ||
        $(el).attr("title") ||
        $(el).find("img[alt]").attr("alt") ||
        ""
      )
        .replace(/\s+/g, " ")
        .trim(),
    }))
    .get();

  const structuredLines = extractJsonLd($);
  const accordionLines: string[] = [];
  // Many Shopify themes place FAQ questions and answers inside <accordion><template> slots.
  $("accordion").each((_, el) => {
    const segments: string[] = [];
    $(el)
      .find("template")
      .each((__, tpl) => {
        const t = cleanText($(tpl).html() || "");
        if (t) segments.push(t);
      });
    const combined = segments.join(" ").trim();
    if (combined.length > 15 && !accordionLines.includes(combined))
      accordionLines.push(combined);
  });
  $("details").each((_, el) => {
    if ($(el).parents("nav,header,footer").length) return;
    const q = cleanText($(el).find("summary").first().text());
    const clone = $(el).clone();
    clone.find("summary,script,style").remove();
    const a = cleanText(clone.text());
    const combined = q && a ? `${q} ${a}` : "";
    if (
      combined.length > 15 &&
      combined.length < 900 &&
      !accordionLines.includes(combined)
    )
      accordionLines.push(combined);
  });

  // Footers are dropped below (menus repeat on every page), but many small shops put their only
  // email address and phone number there: keep just those.
  const footerContacts = new Set<string>();
  $("footer a[href^='mailto:'], footer a[href^='tel:']").each((_, el) => {
    const href = $(el).attr("href") || "";
    const value = decodeURIComponent(href.replace(/^(mailto|tel):/i, "").split("?")[0]).trim();
    if (value && value.length < 80) footerContacts.add(value);
  });
  $(
    'script,style,noscript,iframe,svg,nav,footer,header,form,button,[hidden],[aria-hidden="true"],template',
  ).remove();
  const root = $("main").length ? $("main").first() : $("body");
  const parts: string[] = [];
  const pushPart = (value: string) => {
    const t = value.replace(/\s+/g, " ").trim();
    if (t && !parts.includes(t)) parts.push(t);
  };

  // Tables (size charts, price lists, opening hours) become one line per row that keeps its
  // column names, so "M | 96-101 | 81-86" reads as "Size M: Chest 96-101; Waist 81-86".
  for (const line of tableLines($, root)) pushPart(line);
  // Menus and price lists built from small blocks: "Latte" and "£3.20" in separate tags.
  for (const line of priceLines($, root)) pushPart(line);

  root.find("h1,h2,h3,h4,p,li,dt,dd,address,td,blockquote").each((_, el) => {
    if ($(el).children("p,li").length) return;
    if ($(el).closest("table[data-welcly-read]").length) return;
    const tag = el.tagName?.toLowerCase() || "";
    const t = $(el).text().replace(/\s+/g, " ").trim();
    if (/^h[1-4]$|^dt$/.test(tag)) {
      // Wix and other builders often style whole paragraphs as headings ("Hello friends! I am
      // working part-time…" is an <h2>): a long heading is body text, not something to drop.
      if (t.length > 2 && t.length < 1100) pushPart(t);
    } else if (t.length > 12 || (tag === "p" && t.length >= 4 && /^[A-Z\s&-]+$/.test(t))) {
      pushPart(t);
    }
  });
  for (const line of accordionLines) pushPart(line);
  for (const line of structuredLines) pushPart(line);
  if (parts.join("\n").length < 240) {
    root.find("div,section,article").each((_, el) => {
      if (
        $(el).children("div,p,li,ul,ol,table,section,article,h1,h2,h3,h4")
          .length
      )
        return;
      const t = $(el).text().replace(/\s+/g, " ").trim();
      if (t.length > 20 && t.length < 600) pushPart(t);
    });
  }
  root.find("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    if (!/\/(products|product|collections|category)\//i.test(href)) return;
    const t = $(el).text().replace(/\s+/g, " ").trim();
    if (
      t.length > 2 &&
      t.length < 120 &&
      !/^(shop now|learn more|buy now|view all|see all|quick add|quick shop)$/i.test(
        t,
      )
    )
      pushPart(t);
  });
  if (metaDesc.length > 25 && metaDesc.length < 400 && parts.join("\n").length < 600)
    pushPart(metaDesc);
  const footerOnly = [...footerContacts].filter((c) => !parts.some((p) => p.includes(c)));
  if (footerOnly.length) {
    const emails = footerOnly.filter((c) => c.includes("@"));
    const phones = footerOnly.filter((c) => !c.includes("@"));
    pushPart(
      [emails.length ? `Email us at ${emails.join(" or ")}.` : "", phones.length ? `Call us on ${phones.join(" or ")}.` : ""]
        .filter(Boolean)
        .join(" "),
    );
  }

  const text = (
    parts.join("\n") || root.text().replace(/\s+/g, " ").trim()
  ).slice(0, 26000);
  const title = (heading || documentTitle || siteName).slice(0, 160);
  return { title, siteName, text, links };
}

const pinnedAgents = new Map<
  string,
  { agent: Agent; expires: number; timer: NodeJS.Timeout }
>();

async function getPinnedAgent(hostname: string): Promise<Agent> {
  const now = Date.now();
  const cached = pinnedAgents.get(hostname);
  if (cached && cached.expires > now) return cached.agent;
  const addresses = await lookup(hostname, { all: true });
  if (!addresses.length || addresses.some((x) => !isPublicAddress(x.address)))
    throw new Error("This website resolves to a private or reserved address.");
  // Pin the validated DNS answer to the connection, preventing DNS rebinding.
  const selected = addresses[0];
  const agent = new Agent({
    keepAliveTimeout: 10000,
    keepAliveMaxTimeout: 20000,
    connect: {
      lookup: (_host, options, callback) => {
        if (typeof options === "object" && options.all)
          callback(null, [selected]);
        else callback(null, selected.address, selected.family);
      },
    },
  });
  const timer = setTimeout(() => {
    pinnedAgents.delete(hostname);
    void agent.close();
  }, 20000);
  timer.unref();
  pinnedAgents.set(hostname, { agent, expires: now + 20000, timer });
  return agent;
}

/**
 * Local development only: cookies for a test store the owner unlocked with its
 * storefront password. Never used in production builds.
 */
// Shared across route bundles in the same dev server process.
const storefrontCookies: Map<string, string> = ((
  globalThis as { __welclyStorefrontCookies?: Map<string, string> }
).__welclyStorefrontCookies ??= new Map());
const devOnly = process.env.NODE_ENV === "development";

function mergeCookies(existing: string, setCookies: string[]) {
  const jar = new Map<string, string>();
  for (const part of existing.split(/;\s*/).filter(Boolean)) {
    const [k, ...v] = part.split("=");
    jar.set(k, v.join("="));
  }
  for (const line of setCookies) {
    const [pair] = line.split(";");
    const [k, ...v] = pair.split("=");
    if (k) jar.set(k.trim(), v.join("="));
  }
  return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
}

/** Dev only: unlock a password-protected Shopify test store with the password its owner typed. */
export async function unlockStorefront(site: string, password: string) {
  if (!devOnly) throw new Error("Storefront passwords are only for local testing.");
  const home = normalizeSite(site);
  const hostname = home.hostname;
  const agent = await getPinnedAgent(hostname);
  const ua =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const formUrl = new URL("/password", home.origin);
  const page = await secureFetch(formUrl, {
    dispatcher: agent,
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
    headers: { "user-agent": ua, accept: "text/html" },
  });
  let cookies = mergeCookies("", page.headers.getSetCookie());
  const html = await page.text();
  const token = html.match(/name="authenticity_token" value="([^"]+)"/)?.[1] ?? "";
  const post = await secureFetch(formUrl, {
    dispatcher: agent,
    method: "POST",
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
    headers: {
      "user-agent": ua,
      accept: "text/html",
      "content-type": "application/x-www-form-urlencoded",
      cookie: cookies,
    },
    body: new URLSearchParams({ form_type: "storefront_password", utf8: "✓", authenticity_token: token, password }).toString(),
  });
  await post.body?.cancel();
  const landed = post.headers.get("location") ?? "";
  cookies = mergeCookies(cookies, post.headers.getSetCookie());
  const names = cookies.split(/;\s*/).map((c) => c.split("=")[0]);
  console.info(`[welcly dev] storefront unlock for ${hostname}: POST ${post.status} -> ${new URL(landed || "/", home).pathname}, token ${token ? "found" : "missing"}, cookies [${names.join(", ")}]`);
  // Older stores set storefront_digest; newer ones keep the unlock in _shopify_essential.
  // A wrong password sends you back to /password.
  if (post.status !== 302 || /\/password/.test(landed))
    throw new Error("That storefront password did not unlock the store.");
  storefrontCookies.set(hostname, cookies);
}

export async function fetchPublicWithUrl(
  url: URL,
  host: string,
  redirects = 0,
  accept: "text/html" | "application/json" | "application/xml" | "text/plain" | "application/pdf" = "text/html",
  browserUa = false,
  conditional?: { etag?: string | null; lastModified?: string | null },
): Promise<{
  body: string;
  finalUrl: URL;
  bytes?: Uint8Array;
  notModified?: boolean;
  etag?: string | null;
  lastModified?: string | null;
}> {
  if (!sameSiteHost(url.hostname, host) || redirects > 5)
    throw new Error("A page redirected away from the shop website.");
  normalizeSite(url.href);
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const agent = await getPinnedAgent(hostname);
  // Shopify edges rate-limit /products.json on custom or browser strings unless prefixed with node.
  const ua = browserUa
    ? "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    : "node (Welcly/1.0; public shop pages; +https://welcly.vercel.app)";
  let response;
  try {
    response = await secureFetch(url, {
      dispatcher: agent,
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
      headers: {
        "user-agent": ua,
        accept,
        "accept-language": "en-US,en;q=0.9",
        ...(conditional?.etag ? { "if-none-match": conditional.etag } : {}),
        ...(conditional?.lastModified
          ? { "if-modified-since": conditional.lastModified }
          : {}),
        ...(devOnly && storefrontCookies.has(hostname)
          ? { cookie: storefrontCookies.get(hostname)! }
          : {}),
      },
    });
  } catch (error) {
    if (!browserUa && accept === "text/html")
      return fetchPublicWithUrl(url, host, redirects, accept, true, conditional);
    throw error;
  }
  if (response.status === 304) {
    await response.body?.cancel();
    return {
      body: "",
      finalUrl: url,
      notModified: true,
      etag: response.headers.get("etag") || conditional?.etag || null,
      lastModified:
        response.headers.get("last-modified") || conditional?.lastModified || null,
    };
  }
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    const next = response.headers.get("location");
    if (!next) throw new Error("This page could not be read.");
    return fetchPublicWithUrl(
      new URL(next, url),
      host,
      redirects + 1,
      accept,
      browserUa,
      conditional,
    );
  }
  if (
    !response.ok &&
    !browserUa &&
    accept === "text/html" &&
    (response.status === 403 || response.status === 406)
  ) {
    await response.body?.cancel();
    return fetchPublicWithUrl(url, host, redirects, accept, true, conditional);
  }
  if (response.status === 429 && redirects === 0 && !browserUa) {
    await response.body?.cancel();
    await new Promise((r) => setTimeout(r, 1200));
    return fetchPublicWithUrl(url, host, redirects + 1, accept, browserUa, conditional);
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(
      "The website did not let us read this page. Check the address or try another public page.",
    );
  }
  const contentType = response.headers.get("content-type") || "";
  if (accept === "text/html" && !contentType.includes("text/html")) {
    await response.body?.cancel();
    throw new Error("Please use a website page, rather than a file.");
  }
  if (accept === "application/json" && !contentType.includes("json")) {
    await response.body?.cancel();
    throw new Error("This shop did not publish a product list.");
  }
  if (
    accept === "application/xml" &&
    !/(xml|text\/plain)/i.test(contentType)
  ) {
    await response.body?.cancel();
    throw new Error("This shop did not publish an XML sitemap.");
  }
  if (accept === "application/pdf" && !/pdf|octet-stream/i.test(contentType)) {
    await response.body?.cancel();
    throw new Error("This link is not a PDF.");
  }
  if (accept === "text/plain" && contentType.includes("text/html")) {
    await response.body?.cancel();
    throw new Error("Expected plain text.");
  }
  const maxBytes =
    accept === "application/pdf"
      ? 10_000_000
      : accept === "application/json" || accept === "application/xml"
        ? 3_000_000
        : 2_500_000;
  const reader = response.body?.getReader();
  if (!reader) throw new Error("This page was empty.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      if (accept === "application/json" || accept === "application/pdf")
        throw new Error("This page is too large to read.");
      chunks.push(
        value.subarray(0, Math.max(0, maxBytes - (size - value.byteLength))),
      );
      break;
    }
    chunks.push(value);
  }
  const all = Buffer.concat(chunks);
  const etag = response.headers.get("etag");
  const lastModified = response.headers.get("last-modified");
  if (accept === "application/pdf")
    return { body: "", finalUrl: url, bytes: new Uint8Array(all), etag, lastModified };
  return {
    body: all.toString("utf8"),
    finalUrl: url,
    etag,
    lastModified,
  };
}

async function fetchPublic(
  url: URL,
  host: string,
  redirects = 0,
  accept: "text/html" | "application/json" = "text/html",
): Promise<string> {
  return (await fetchPublicWithUrl(url, host, redirects, accept)).body;
}

type CatalogProduct = {
  id?: number | string;
  title?: string;
  handle?: string;
  product_type?: string;
  vendor?: string;
  tags?: string[] | string;
  body_html?: string;
  options?: { name?: string; values?: string[] }[];
  variants?: { title?: string; price?: string; available?: boolean }[];
};

function cleanTags(rawTags?: string[] | string): string[] {
  const list = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === "string"
      ? rawTags.split(",")
      : [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const trimmed = item.trim();
    const value = (trimmed.includes(":") ? trimmed.split(":").pop() || "" : trimmed)
      .replace(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const key = value.toLowerCase();
    if (
      value.length < 3 ||
      value.length > 28 ||
      seen.has(key) ||
      !/^[a-z0-9][a-z0-9\s&-]+$/i.test(value) ||
      /^(all|new|upsell|test|draft|hidden|nofind|ygroup|badge|filter|meta|swym|okendo|yotpo|klaviyo|loop|route|search|sort|sync|import|export|gid|back in stock|bestseller|best seller|featured|limit|promo|gift|final sale|[0-9]+)$/i.test(
        value,
      )
    )
      continue;
    seen.add(key);
    out.push(value);
    if (out.length >= 6) break;
  }
  return out;
}

export function productLine(product: CatalogProduct, currencySymbol = "$") {
  if (!product.title) return "";
  const rawTagText = Array.isArray(product.tags)
    ? product.tags.join(" ")
    : String(product.tags || "");
  if (
    /^sample$/i.test(product.product_type || "") ||
    /\b(algolia[_-]?ignore|nosto[_-]?exclude|free[_-]?sample|gwp)\b/i.test(
      rawTagText,
    ) ||
    /\bdeluxe sample\b/i.test(product.title)
  )
    return "";
  const options = (product.options || [])
    .flatMap((option) => option.values || [])
    .filter((value) => value && value !== "Default Title")
    .slice(0, 8);
  const price = product.variants?.find((variant) => variant.price)?.price;
  if (price === "0.00" || price === "0") return "";
  const tags = cleanTags(product.tags);
  const plain = cleanText(product.body_html || "")
    .replace(/\.\s+/g, "; ")
    .replace(/\.$/, "")
    .slice(0, 480);
  const typeText = product.product_type?.trim();
  const detail = [
    product.title.trim(),
    typeText ? `type ${typeText}` : "",
    options.length ? `options ${options.join(", ")}` : "",
    price ? `price ${currencySymbol}${price}` : "",
    tags.length ? `tags ${tags.join(", ")}` : "",
    plain,
  ]
    .filter(Boolean)
    .join(", ");
  return `Product: ${detail}.`;
}

async function readCatalog(home: URL, collectionHrefs: string[] = []) {
  const origin = new URL("/", home.origin);
  const collectionHandles = new Set<string>();
  for (const href of collectionHrefs) {
    try {
      const m = new URL(href, origin).pathname.match(/\/collections\/([^/?#]+)/i);
      if (m?.[1]) collectionHandles.add(m[1].toLowerCase());
    } catch {
      /* Ignore invalid collection URLs. */
    }
  }
  const urls: URL[] = [
    new URL("/collections/best-sellers/products.json?limit=100", origin),
    new URL("/products.json?limit=150&page=1", origin),
    new URL("/collections/all/products.json?limit=100", origin),
    new URL("/products.json?limit=150&page=2", origin),
    ...[...collectionHandles]
      .filter((h) => h !== "best-sellers" && h !== "all")
      .slice(0, 4)
      .map((h) => new URL(`/collections/${h}/products.json?limit=50`, origin)),
  ];
  const lines: string[] = [];
  const seenKeys = new Set<string>();
  const topHandlesByType = new Map<string, string>();
  const extraHandles: string[] = [];

  for (let i = 0; i < urls.length; i += 2) {
    if (lines.length >= 120) break;
    const batch = await Promise.allSettled(
      urls.slice(i, i + 2).map(async (u) =>
        JSON.parse(await fetchPublic(u, home.hostname, 0, "application/json")) as {
          products?: CatalogProduct[];
        },
      ),
    );
    for (const res of batch) {
      if (res.status !== "fulfilled") continue;
      for (const product of res.value.products || []) {
        const key = String(
          product.handle || product.id || product.title || "",
        ).toLowerCase();
        if (!key || seenKeys.has(key)) continue;
        const line = productLine(product);
        if (!line) continue;
        seenKeys.add(key);
        lines.push(line);
        if (product.handle && /^[a-z0-9-_]+$/i.test(product.handle)) {
          const typeKey = (product.product_type || "general").toLowerCase();
          if (!topHandlesByType.has(typeKey) && topHandlesByType.size < 4)
            topHandlesByType.set(typeKey, product.handle);
          else if (extraHandles.length < 4) extraHandles.push(product.handle);
        }
        if (lines.length >= 160) break;
      }
    }
  }
  const productUrls = [
    ...topHandlesByType.values(),
    ...extraHandles,
  ]
    .slice(0, 3)
    .map((handle) => new URL(`/products/${handle}`, origin).href);

  return {
    text: lines.join("\n").slice(0, 32000),
    productUrls,
  };
}

function looksLikeShopify(html: string, links: { href: string }[]) {
  if (/cdn\.shopify\.com|Shopify\.theme|myshopify\.com/i.test(html)) return true;
  return links.some((link) =>
    /\/(products|collections|policies|pages)\//i.test(link.href),
  );
}

function fingerprintText(text: string) {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .slice(0, 400);
}

function buildCandidates(
  home: URL,
  linked: string[],
  shopifyLike: boolean,
): string[] {
  const origin = new URL("/", home.origin);
  const out = [...linked];
  const add = (path: string) => {
    const href = new URL(path, origin).href;
    if (href !== home.href && !out.includes(href)) out.push(href);
  };
  const joined = out.join(" ");
  // Shopify policy/page paths 404 or soft-redirect to promo shells on SFCC and similar platforms.
  if (shopifyLike) {
    if (!/ship|deliver/i.test(joined)) add("/policies/shipping-policy");
    if (!/return|refund|exchange/i.test(joined)) add("/policies/refund-policy");
    if (!/faq|question|help/i.test(joined)) add("/pages/faq");
    if (!/about|story/i.test(joined)) add("/pages/about");
  } else if (!out.length) {
    for (const path of FALLBACK_PATHS.filter(
      (p) => !p.startsWith("/policies/") && !p.startsWith("/pages/"),
    ))
      add(path);
  }
  if (!out.length) {
    for (const path of FALLBACK_PATHS) add(path);
  }
  return out.slice(0, 12);
}

export async function crawlSite(input: string, shopId: string) {
  const initialHome = normalizeSite(input),
    started = Date.now();
  try {
    const firstFetch = await fetchPublicWithUrl(
      initialHome,
      initialHome.hostname,
    );
    const home = firstFetch.finalUrl;
    const first = extractPage(firstFetch.body, home.href);
    if (first.text.length < 60)
      throw new Error(
        "We could not find enough readable text. Try a public about, shipping, or FAQ page.",
      );
    const shopifyLike = looksLikeShopify(firstFetch.body, first.links);
    const linked = selectShopPages(home, first.links);
    const candidates = buildCandidates(home, linked, shopifyLike);
    const results = [{ ...first, url: home.href }];
    const crawledUrls = new Set<string>([home.href]);
    const seenText = new Set<string>([fingerprintText(first.text)]);
    let skipped = 0;

    // Small batches keep the total crawl bounded and respect the origin server.
    for (let i = 0; i < candidates.length; i += 3) {
      if (Date.now() - started > 38000) {
        skipped += candidates.length - i;
        break;
      }
      const batch = await Promise.allSettled(
        candidates.slice(i, i + 3).map(async (u) => {
          const fetched = await fetchPublicWithUrl(new URL(u), home.hostname);
          const finalHref = fetched.finalUrl.href;
          return {
            ...extractPage(fetched.body, finalHref),
            url: finalHref,
          };
        }),
      );
      for (const result of batch) {
        if (result.status !== "fulfilled" || result.value.text.length <= 40) {
          skipped++;
          continue;
        }
        const fp = fingerprintText(result.value.text);
        if (crawledUrls.has(result.value.url) || seenText.has(fp)) {
          skipped++;
          continue;
        }
        results.push(result.value);
        crawledUrls.add(result.value.url);
        seenText.add(fp);
      }
    }

    let catalog = { text: "", productUrls: [] as string[] };
    if (shopifyLike) {
      const collectionHrefs = candidates.filter((href) =>
        COLLECTION_PATH.test(new URL(href).pathname),
      );
      catalog = await readCatalog(home, collectionHrefs);
      const catalogUrl = new URL("/products.json", home.origin).href;
      if (catalog.text.length > 80 && !crawledUrls.has(catalogUrl)) {
        results.push({
          title: "Products",
          siteName: first.siteName,
          text: catalog.text,
          links: [],
          url: catalogUrl,
        });
        crawledUrls.add(catalogUrl);
      }

      const existingProducts = [...crawledUrls].filter((u) =>
        PRODUCT_PATH.test(new URL(u).pathname),
      ).length;
      const detailTargets = catalog.productUrls
        .filter((u) => !crawledUrls.has(u))
        .slice(0, Math.max(0, 2 - existingProducts));
      if (detailTargets.length && Date.now() - started < 48000) {
        const detailBatch = await Promise.allSettled(
          detailTargets.map(async (u) => {
            const fetched = await fetchPublicWithUrl(new URL(u), home.hostname);
            const finalHref = fetched.finalUrl.href;
            return {
              ...extractPage(fetched.body, finalHref),
              url: finalHref,
            };
          }),
        );
        for (const result of detailBatch) {
          if (result.status !== "fulfilled" || result.value.text.length <= 40)
            continue;
          const fp = fingerprintText(result.value.text);
          if (crawledUrls.has(result.value.url) || seenText.has(fp)) continue;
          results.push(result.value);
          crawledUrls.add(result.value.url);
          seenText.add(fp);
        }
      }
    }

    const pages: SourcePage[] = results.map((x) => ({
      id: randomUUID(),
      shop_id: shopId,
      url: x.url,
      title: x.title.replace(/\.css-[a-z0-9_-]+/gi, " ").replace(/\s+/g, " ").trim(),
      text: x.text,
      fetched_at: new Date().toISOString(),
    }));
    return {
      name: shopNameFrom(first.siteName || first.title),
      url: new URL("/", home.origin).href,
      pages,
      skipped,
    };
  } finally {
    for (const [hostKey, entry] of pinnedAgents.entries()) {
      if (sameSiteHost(hostKey, initialHome.hostname)) {
        clearTimeout(entry.timer);
        pinnedAgents.delete(hostKey);
        await entry.agent.close();
      }
    }
  }
}

/**
 * A request to an API on a shop's own public site (for example its WooCommerce REST API),
 * with the same protection as page reads: HTTPS only, the address must resolve to a public
 * IP (pinned for the connection, so DNS cannot be switched mid-request), no redirects.
 */
export async function fetchShopApi(
  url: URL,
  init: { method?: "GET" | "POST"; headers?: Record<string, string>; body?: string; timeoutMs?: number } = {},
) {
  if (url.protocol !== "https:") throw new Error("The shop's API must use https.");
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const agent = await getPinnedAgent(hostname);
  const response = await secureFetch(url, {
    method: init.method || "GET",
    dispatcher: agent,
    redirect: "manual",
    signal: AbortSignal.timeout(init.timeoutMs ?? 10000),
    headers: { "user-agent": "Welcly/1.0 (order lookup)", accept: "application/json", ...init.headers },
    body: init.body,
  });
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel();
    throw Object.assign(new Error("The shop's API redirected."), { status: response.status });
  }
  return response;
}
