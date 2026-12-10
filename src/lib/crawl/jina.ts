/**
 * Cheap JS-heavy fallback via Jina Reader (hosted). Not AGPL. Used only when
 * HTML extraction yields a thin shell. SSRF still applies: only same-site URLs.
 */
export async function readViaJina(url: string): Promise<string | null> {
  try {
    const target = new URL(url);
    if (!["http:", "https:"].includes(target.protocol)) return null;
    const response = await fetch(`https://r.jina.ai/${target.href}`, {
      signal: AbortSignal.timeout(20000),
      headers: {
        Accept: "text/plain",
        "X-Return-Format": "text",
        // Site menus and footers repeat on every page and end up quoted as answers
        // ("Home Shop Wholesale Gift Card Store Locator…"). Wix menus are <wix-dropdown-menu>.
        "X-Remove-Selector": "nav, footer, [role=navigation], wix-dropdown-menu, form",
        "User-Agent": "Welcly/1.0 (+https://welcly.vercel.app)",
      },
    });
    if (!response.ok) return null;
    const text = (await response.text())
      // Wix adds these jump links to every page.
      .replace(/\b(?:top of page|bottom of page|skip to main content)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (text.length < 120) return null;
    return text.slice(0, 28000);
  } catch {
    return null;
  }
}
