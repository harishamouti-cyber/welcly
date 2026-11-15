export type SourcePage = {
  id: string;
  shop_id: string;
  url: string;
  title: string;
  text: string;
  fetched_at: string;
};
// Owner notes are stored as a source page under a reserved URL that cannot
// collide with a crawled page and is preserved across re-crawls.
export const OWNER_NOTES_URL = "welcly:owner-notes";
export const OWNER_NOTES_TITLE = "Owner notes";
export const OWNER_NOTES_MAX = 4000;
// Pasted content: a fallback source for sites the crawler can't read.
export const PASTED_URL = "welcly:pasted-content";
export const PASTED_TITLE = "From your website";
export const PASTED_MAX = 20000;
export type Shop = {
  id: string;
  slug: string;
  name: string;
  site_url: string;
  greeting: string;
  unknown_reply: string;
  brand_color: string;
  visits_enabled: boolean;
  notify_email: string | null;
  owner_id: string | null;
  claim_hash: string | null;
  created_at: string;
  message_count: number;
  message_period: string;
};
export type PublicShop = Pick<
  Shop,
  | "id"
  | "slug"
  | "name"
  | "site_url"
  | "greeting"
  | "unknown_reply"
  | "brand_color"
  | "visits_enabled"
>;
export type Lead = {
  id: string;
  shop_id: string;
  email: string;
  note: string;
  kind: "email" | "visit";
  created_at: string;
  notification_status: "pending" | "sent" | "unconfigured" | "failed";
};
export type Citation = { title: string; url: string; quote: string };
export type Answer = {
  content: string;
  sources: Citation[];
  unknown: boolean;
  prompt?: "email" | "visit";
};
export type ChatMessage = {
  id: string;
  shop_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  // true when the clerk could not answer this (the question and its decline)
  unknown: boolean;
};
export function publicShop(s: Shop): PublicShop {
  return {
    id: s.id,
    slug: s.slug,
    name: s.name,
    site_url: s.site_url,
    greeting: s.greeting,
    unknown_reply: s.unknown_reply,
    brand_color: s.brand_color,
    visits_enabled: s.visits_enabled,
  };
}
