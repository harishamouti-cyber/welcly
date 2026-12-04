import { adminDb } from "./supabase";
import { fetchShopApi } from "./crawler";
import { logEvent } from "./log";
import { backInStock, fresh, liveVariants, restockEmail, watchedProduct } from "./restock";
import { botName, type CatalogItem, type RestockWatch, type SetupState } from "./types";

/**
 * Sends back-in-stock emails. Each shop's watch list is rewritten without the items that came
 * back before any email goes out, so a second run at the same time cannot send twice.
 */
export async function runRestock(limitShops = 30) {
  const db = adminDb();
  const { data: shops, error } = await db
    .from("shops")
    .select("id,name,bot_name,notify_email,paused,leads_enabled,catalog,setup")
    .not("setup->restock", "is", null)
    .limit(limitShops);
  if (error) throw new Error(error.message);
  let sent = 0;
  for (const shop of shops || []) {
    const setup = (shop.setup || {}) as SetupState;
    const watches = fresh(setup.restock);
    if (shop.paused || shop.leads_enabled === false) continue;
    const catalog = (shop.catalog || []) as CatalogItem[];
    const variantsByUrl = new Map<string, Awaited<ReturnType<typeof liveVariants>>>();
    const due: RestockWatch[] = [];
    for (const w of watches) {
      if (!variantsByUrl.has(w.url))
        variantsByUrl.set(w.url, await liveVariants(w.url, (u) => fetchShopApi(u, { timeoutMs: 4000 }) as never));
      if (backInStock(w, variantsByUrl.get(w.url) || null, watchedProduct(w.url, catalog))) due.push(w);
    }
    const keep = watches.filter((w) => !due.includes(w));
    if (keep.length === (setup.restock || []).length) continue;
    const { error: saveError } = await db
      .from("shops")
      .update({ setup: { ...setup, restock: keep.length ? keep : undefined } })
      .eq("id", shop.id);
    if (saveError || !due.length) continue;
    const { data: leads } = await db.from("leads").select("id,email").in("id", due.map((w) => w.lead));
    const emails = new Map((leads || []).map((l) => [l.id as string, l.email as string]));
    for (const watch of due) {
      const to = emails.get(watch.lead);
      if (!to) continue; // The shopper's data was erased.
      const mail = restockEmail({ shopName: shop.name, botName: botName({ bot_name: shop.bot_name } as never), watch });
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [to],
          ...(shop.notify_email ? { reply_to: shop.notify_email } : {}),
          subject: mail.subject,
          text: mail.text,
          html: mail.html,
        }),
        signal: AbortSignal.timeout(10000),
      }).catch(() => null);
      if (res?.ok) sent++;
      logEvent("restock_email", { shop: shop.id, ok: Boolean(res?.ok) });
    }
  }
  return sent;
}
