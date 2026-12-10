/**
 * Which website builder a shop's homepage was made with, from marks every page of that builder
 * carries. Used to open the right "put it on your site" steps first. Null when unsure.
 */
export type SitePlatform = "shopify" | "wordpress" | "wix" | "squarespace" | "webflow";

export function detectPlatform(html: string): SitePlatform | null {
  const head = html.slice(0, 400000);
  if (/cdn\.shopify\.com|Shopify\.theme|myshopify\.com/i.test(head)) return "shopify";
  if (/static\.wixstatic\.com|wix-warmup-data|_wixCssImports|<meta[^>]+generator[^>]+Wix/i.test(head)) return "wix";
  if (/static1\.squarespace\.com|Static\.SQUARESPACE_CONTEXT|<!-- This is Squarespace/i.test(head)) return "squarespace";
  if (/data-wf-site=|assets\.website-files\.com|cdn\.prod\.website-files\.com/i.test(head)) return "webflow";
  if (/wp-content\/|wp-includes\/|<meta[^>]+generator[^>]+WordPress/i.test(head)) return "wordpress";
  return null;
}
