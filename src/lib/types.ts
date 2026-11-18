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
export type ResyncInterval = "off" | "daily" | "weekly";
export type ShopPlan = "draft" | "pro";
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
  resync_interval?: ResyncInterval;
  starter_questions?: string[];
  launcher_position?: "left" | "right";
  show_powered_by?: boolean;
  auto_language?: boolean;
  plan?: ShopPlan;
  plan_status?: string;
  billing_customer_id?: string | null;
  billing_subscription_id?: string | null;
  last_synced_at?: string | null;
  booking_link?: string | null;
  hours_open?: string | null;
  hours_close?: string | null;
  hours_tz?: string | null;
  /** Extra origins allowed to embed the widget. Empty means the shop site only. */
  allowed_domains?: string[];
  /** Tone and rules. They cannot add facts that are not on the site. */
  instructions?: string | null;
  /** Path fragments the crawler skips, such as /blogs or /account. */
  excluded_paths?: string[];
  webhook_url?: string | null;
  webhook_secret?: string | null;
  api_key_hash?: string | null;
  api_key_prefix?: string | null;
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
  | "starter_questions"
  | "launcher_position"
  | "show_powered_by"
  | "auto_language"
  | "plan"
>;
export type Lead = {
  id: string;
  shop_id: string;
  email: string;
  phone?: string | null;
  note: string;
  kind: "email" | "visit" | "handoff";
  created_at: string;
  notification_status: "pending" | "sent" | "unconfigured" | "failed";
};
export type BookingService = {
  id: string;
  shop_id: string;
  name: string;
  duration_min: number;
  price: string | null;
  created_at: string;
};
export type BookingSlot = {
  id: string;
  shop_id: string;
  service_id: string;
  starts_at: string;
  created_at: string;
};
export type Booking = {
  id: string;
  shop_id: string;
  service_id: string | null;
  slot_id: string | null;
  visitor_name: string | null;
  email: string;
  phone: string | null;
  note: string | null;
  status: "requested" | "cancelled";
  created_at: string;
};
export type OpenSlot = {
  id: string;
  service_id: string;
  service_name: string;
  starts_at: string;
  duration_min: number;
  price: string | null;
};
export type Citation = { title: string; url: string; quote: string };
export type Answer = {
  content: string;
  sources: Citation[];
  unknown: boolean;
  prompt?: "email" | "visit" | "handoff" | "booking";
  cards?: CatalogItem[];
  chips?: string[];
  slots?: OpenSlot[];
  ask_contact?: boolean;
  /** 0 to 1. Lower when the pages did not contain the answer. */
  confidence?: number;
};
export type ChatMessage = {
  id: string;
  shop_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  conversation_id?: string | null;
  unknown?: boolean;
};
export type ShopConversation = {
  id: string;
  shop_id: string;
  started_at: string;
  last_at: string;
  visitor_lang: string | null;
  needs_reply: boolean;
  handoff_email: string | null;
  handoff_note: string | null;
  preview: string;
};
export type KnowledgeDoc = {
  id: string;
  shop_id: string;
  kind: "text" | "pdf" | "qa";
  title: string;
  content: string;
  page_id: string | null;
  created_at: string;
};
export type ShopMember = {
  id: string;
  shop_id: string;
  email: string;
  user_id: string | null;
  role: "owner" | "member";
  invited_at: string;
  accepted_at: string | null;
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
    starter_questions: s.starter_questions || [],
    launcher_position: s.launcher_position || "right",
    show_powered_by: s.show_powered_by !== false,
    auto_language: s.auto_language !== false,
    plan: s.plan || "draft",
  };
}
export function isPro(shop: Shop | PublicShop) {
  return shop.plan === "pro";
}
