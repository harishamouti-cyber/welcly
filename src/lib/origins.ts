/**
 * Origins a shop's widget may run on. The crawler stores the address the
 * homepage finally redirected to, which is often the `www.` host, while the
 * owner may paste the embed on the bare domain (or the reverse). Both forms
 * belong to the same shop, so both are allowed.
 */
export function shopOrigins(siteUrl: string): string[] {
  let url: URL;
  try {
    url = new URL(siteUrl);
  } catch {
    return [];
  }
  const out = new Set<string>([url.origin]);
  const host = url.hostname;
  const twin = host.startsWith("www.") ? host.slice(4) : `www.${host}`;
  if (twin.includes(".")) {
    const alt = new URL(url.origin);
    alt.hostname = twin;
    out.add(alt.origin);
  }
  return [...out];
}
