import { cookies } from "next/headers";
import { getDraftShops } from "./store";
import { validClaim } from "./security";
import type { Shop } from "./types";

/** How long a browser can open an unclaimed draft (the claim cookie and the check both use it). */
export const DRAFT_DAYS = 7;

/** Whole days left before an unclaimed draft can no longer be opened from this browser. */
export function draftDaysLeft(shop: Pick<Shop, "created_at">, now = Date.now()) {
  const left = DRAFT_DAYS * 86400000 - (now - Date.parse(shop.created_at));
  return Math.max(0, Math.ceil(left / 86400000));
}

/** Drafts this browser made and can still open: valid claim cookie, unclaimed, not too old. */
export async function draftsInThisBrowser(): Promise<Shop[]> {
  const jar = await cookies();
  const tokens = new Map(
    jar
      .getAll()
      .filter((c) => c.name.startsWith("welcly-draft-"))
      .map((c) => [c.name.slice("welcly-draft-".length), c.value] as const),
  );
  if (!tokens.size) return [];
  const shops = await getDraftShops([...tokens.keys()]);
  return shops
    .filter((s) => draftDaysLeft(s) > 0 && validClaim(tokens.get(s.id), s.claim_hash))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}
