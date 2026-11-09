import { redirect, notFound } from "next/navigation";
import { getShop } from "./store";
import { ownerAccess } from "./security";
export async function ownedShop(slug: string, tab = "") {
  const shop = await getShop(slug);
  if (!shop) notFound();
  if (!(await ownerAccess(shop)))
    redirect(`/login?next=${encodeURIComponent(`/dashboard/${slug}${tab}`)}`);
  return shop;
}
