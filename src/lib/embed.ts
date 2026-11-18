/**
 * Embed code for one chatbot. Two options:
 * - script: a floating bubble (embed.js). The API only answers origins on
 *   the chatbot's allowlist (its site plus allowed_domains).
 * - iframe: an inline chat box. The page sends a frame-ancestors CSP built
 *   from the same allowlist, so other sites cannot frame it.
 */
export function embedSnippets(baseUrl: string, slug: string, botName?: string | null) {
  const base = baseUrl.replace(/\/$/, "");
  const title = (botName?.trim() || "Mae").replace(/[<>"&]/g, "");
  return {
    snippet: `<script src="${base}/embed.js" data-chatbot="${slug}" defer></script>`,
    iframe: `<iframe src="${base}/a/${slug}?embed=1" title="Chat with ${title}" width="400" height="640" style="border:0;max-width:100%" loading="lazy"></iframe>`,
  };
}
