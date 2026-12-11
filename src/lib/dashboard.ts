import { redirect, notFound } from "next/navigation";
import { getShop } from "./store";
import { resumeStalledCrawl } from "./crawl/resume";
import { needsSecondStep, ownerAccess } from "./security";
export async function ownedShop(slug: string, tab = "") {
  const shop = await getShop(slug);
  if (!shop) notFound();
  const next = encodeURIComponent(`/dashboard/${slug}${tab}`);
  if (!(await ownerAccess(shop))) {
    // Signed in, but the two-step code is still to come: ask for it, then come back here.
    if (await needsSecondStep()) redirect(`/login/verify?next=${next}`);
    redirect(`/login?next=${next}`);
  }
  // Opening Studio restarts background reading that stalled.
  resumeStalledCrawl(shop);
  return shop;
}
