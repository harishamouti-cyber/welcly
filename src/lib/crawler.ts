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
  /about|contact|shipping|delivery|returns|faq|hours|polic|visit|question/i;
const BLOCKED_PATH = /admin|account|login|cart|checkout|wp-admin|wp-login/i;
const FALLBACK_PATHS = [
  "/about",
  "/contact",
  "/pages/about",
  "/pages/contact",
  "/policies/shipping-policy",
  "/policies/refund-policy",
  "/faq",
];
export function shopNameFrom(siteName: string) {
  const name = siteName.split(/\s[|–—]\s/)[0]?.trim().slice(0, 80);
  return name || "Shop";
}
export function selectInfoPages(
  home: URL,
  links: { href: string; text: string }[],
) {
  const found: string[] = [];
  for (const link of links) {
    let href: string | null = null;
    try {
      const u = new URL(link.href, home);
      u.hash = "";
      u.search = "";
      const label = `${u.pathname} ${link.text}`.slice(0, 240);
      if (
        u.hostname === home.hostname &&
        ["http:", "https:"].includes(u.protocol) &&
        !u.username &&
        !u.password &&
        INFO_PAGE.test(label) &&
        !BLOCKED_PATH.test(u.pathname) &&
        u.href !== home.href
      )
        href = u.href;
    } catch {
      href = null;
    }
    if (href && !found.includes(href)) found.push(href);
    if (found.length >= 7) break;
  }
  return found;
}
export function extractPage(html: string, url: string) {
  const $ = cheerio.load(html);
  const documentTitle = $("title").first().text().replace(/\s+/g, " ").trim();
  const siteName = (
    $('meta[property="og:site_name"]').attr("content") ||
    documentTitle ||
    new URL(url).hostname
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  const heading = ($("main h1").first().text() || $("h1").first().text())
    .replace(/\s+/g, " ")
    .trim();
  // Collect links before chrome is removed. Shop menus usually live in header, nav, or footer.
  const links = $("a[href]")
    .map((_, el) => ({
      href: $(el).attr("href") || "",
      text: $(el).text().replace(/\s+/g, " ").trim(),
    }))
    .get();
  $(
    'script,style,noscript,iframe,svg,nav,footer,header,form,button,[hidden],[aria-hidden="true"],template',
  ).remove();
  const root = $("main").length ? $("main").first() : $("body");
  const parts: string[] = [];
  root.find("h1,h2,h3,h4,p,li,dt,dd,address,td").each((_, el) => {
    if ($(el).children("p,li").length) return;
    const t = $(el).text().replace(/\s+/g, " ").trim();
    if (t.length > 12 && !parts.includes(t)) parts.push(t);
  });
  const text = (
    parts.join("\n") || root.text().replace(/\s+/g, " ").trim()
  ).slice(0, 18000);
  const title = (heading || documentTitle || siteName).slice(0, 160);
  return { title, siteName, text, links };
}
async function fetchPublic(
  url: URL,
  host: string,
  redirects = 0,
): Promise<string> {
  if (url.hostname !== host || redirects > 3)
    throw new Error("A page redirected away from the shop website.");
  normalizeSite(url.href);
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = await lookup(hostname, { all: true });
  if (!addresses.length || addresses.some((x) => !isPublicAddress(x.address)))
    throw new Error("This website resolves to a private or reserved address.");
  // Pin the validated DNS answer to the connection, preventing DNS rebinding.
  const selected = addresses[0];
  const agent = new Agent({
    connect: {
      lookup: (_host, options, callback) => {
        if (typeof options === "object" && options.all)
          callback(null, [selected]);
        else callback(null, selected.address, selected.family);
      },
    },
  });
  try {
    const response = await secureFetch(url, {
      dispatcher: agent,
      redirect: "manual",
      signal: AbortSignal.timeout(7000),
      headers: {
        "user-agent": "Welcly/1.0 (public shop pages; owner-requested)",
        accept: "text/html",
        "accept-language": "en",
      },
    });
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      const next = response.headers.get("location");
      if (!next) throw new Error("This page could not be read.");
      return fetchPublic(new URL(next, url), host, redirects + 1);
    }
    if (!response.ok)
      throw new Error(
        "The website did not let us read this page. Check the address or try another public page.",
      );
    if (!response.headers.get("content-type")?.includes("text/html"))
      throw new Error("Please use a website page, rather than a file.");
    if (Number(response.headers.get("content-length") || 0) > 1_000_000) {
      await response.body?.cancel();
      throw new Error("This page is too large to read.");
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("This page was empty.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1_000_000) {
        await reader.cancel();
        throw new Error("This page is too large to read.");
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks).toString("utf8");
  } finally {
    await agent.close();
  }
}
export async function crawlSite(input: string, shopId: string) {
  const home = normalizeSite(input),
    started = Date.now();
  const first = extractPage(await fetchPublic(home, home.hostname), home.href);
  if (first.text.length < 60)
    throw new Error(
      "We could not find enough readable text. Try a public about, shipping, or FAQ page.",
    );
  const linked = selectInfoPages(home, first.links);
  const candidates = (
    linked.length
      ? linked
      : FALLBACK_PATHS.map((path) => new URL(path, home).href).filter(
          (href) => href !== home.href,
        )
  ).slice(0, 7);
  const results = [{ ...first, url: home.href }];
  let skipped = 0;
  // Small batches keep the total crawl bounded and respect the origin server.
  for (let i = 0; i < candidates.length; i += 3) {
    if (Date.now() - started > 22000) {
      skipped += candidates.length - i;
      break;
    }
    const batch = await Promise.allSettled(
      candidates.slice(i, i + 3).map(async (u) => ({
        ...extractPage(await fetchPublic(new URL(u), home.hostname), u),
        url: u,
      })),
    );
    for (const result of batch) {
      if (result.status === "fulfilled" && result.value.text.length > 40)
        results.push(result.value);
      else skipped++;
    }
  }
  const pages: SourcePage[] = results.map((x) => ({
    id: randomUUID(),
    shop_id: shopId,
    url: x.url,
    title: x.title,
    text: x.text,
    fetched_at: new Date().toISOString(),
  }));
  return {
    name: shopNameFrom(first.siteName || first.title),
    url: home.href,
    pages,
    skipped,
  };
}
