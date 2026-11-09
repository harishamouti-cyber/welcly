export type SourcePage = {
  id: string;
  shop_id: string;
  url: string;
  title: string;
  text: string;
  fetched_at: string;
};
export type CrawlStatus = "pending" | "running" | "ready" | "failed";
export type CatalogItem = {
  id: string;
  kind: "product" | "service";
  title: string;
  url: string;
  image: string | null;
  price: string | null;
  price_raw: string | null;
  variant: string | null;
  description: string | null;
  fetched_at: string;
};
export type ShopBrand = {
  logo_url: string | null;
  brand_color: string | null;
  brand_font: string | null;
};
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
  crawl_status?: CrawlStatus;
  crawl_pages_done?: number;
  crawl_pages_total?: number;
  crawl_error?: string | null;
  crawl_token?: string | null;
  crawl_queue?: string[];
  logo_url?: string | null;
  brand_font?: string | null;
  brand_locked?: boolean;
  catalog?: CatalogItem[];
  catalog_fetched_at?: string | null;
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
  | "logo_url"
  | "brand_font"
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
  cards?: CatalogItem[];
  chips?: string[];
};
export type ChatMessage = {
  id: string;
  shop_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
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
    logo_url: s.logo_url || null,
    brand_font: s.brand_font || null,
  };
}
