import { activeNotice } from "./notice";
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
  /** From the store's public product data: in stock in at least one option. Null when unknown. */
  available?: boolean | null;
  /** Options that are sold out while others are in stock, e.g. "S, XL". */
  sold_out_options?: string | null;
  /** Shopify first available variant ID for public /cart/{id}:1 add-to-cart links. */
  variant_id?: string | null;
  /** Other stores: a public add-to-cart link on the shop's own site (WooCommerce simple products). */
  cart_url?: string | null;
  /** Every option a shopper can pick (Shopify variants), so the card can add the right one. */
  variants?: CatalogVariant[] | null;
  /** Brand/vendor name when explicitly published by the store (Shopify vendor, JSON-LD brand). */
  brand?: string | null;
  /** ISO 4217 currency code (e.g. "USD", "GBP") when explicitly detected from store data. */
  currency?: string | null;
  /** True when extracted from Schema.org Product / ProductGroup JSON-LD on the product page. */
  structured?: boolean;
};

export type CatalogVariant = {
  id: string;
  /** "M", "Red / M": the option names, as the store writes them. */
  title: string;
  available: boolean | null;
  price: string | null;
};
export type ShopBrand = {
  logo_url: string | null;
  brand_color: string | null;
  brand_font: string | null;
};
export type TrustReportSample = {
  q: string;
  expectUnknown: boolean;
  passed: boolean;
  preview: string;
  sourceTitle?: string;
};
export type TrustReportSummary = {
  ran_at: string;
  total: number;
  known_total: number;
  known_passed: number;
  unknown_total: number;
  unknown_passed: number;
  made_up: number;
  samples?: TrustReportSample[];
  /** Shop questions the self-test expected an answer to and didn't get one: the owner can answer them. */
  missed?: string[];
};
/** Setup checklist progress. Each field is set once, the first time the step happens. */
export type SetupState = {
  customized_at?: string;
  /** Website builder found at the first read, so install steps open on the right one. */
  platform?: "shopify" | "wordpress" | "wix" | "squarespace" | "webflow";
  widget_seen_at?: string;
  widget_seen_host?: string;
  /** Welcome emails already sent, as days after signup: "0,1,3". */
  onboarding_sent?: string;
  /** What changed on the website at the last re-read, in one sentence, and when. */
  last_changes?: string;
  last_changes_at?: string;
  /** The last 20 answer-test runs, newest last: when, how many passed, of how many. */
  test_runs?: { at: string; passed: number; total: number }[];
  /** Optional direct contact options offered when a shopper asks for a real person. */
  handoff_email?: string;
  handoff_phone?: string;
  handoff_whatsapp?: string;
  /** Optional proactive prompt on product pages (off by default). */
  proactive_enabled?: boolean;
  proactive_message?: string;
  /** Token the owner pastes into their Meta app's webhook settings (WhatsApp, Instagram). */
  meta_verify_token?: string;
  /** Send one follow-up email to shoppers who chatted, agreed to contact and left items in the cart. */
  cart_followup_enabled?: boolean;
  /** Offer visitors "remember me on this device" (Welcome back…). On unless switched off. */
  remember_visitors?: boolean;
  /** Publish the owner's answers and approved product questions at /a/<slug>/questions. Off unless switched on. */
  public_qa?: boolean;
  /** Which chat apps are connected (the tokens themselves are in shop_secrets). */
  channels?: { whatsapp?: string | null; instagram?: string | null };
  /** Latest automatic Trust check summary after crawl. */
  trust_report?: TrustReportSummary;
  /** What the most-asked questions were answered with at the last re-read (answer-changes.ts). */
  answer_snapshot?: Array<{ q: string; text: string; source?: string }>;
  /** Answers that changed at a re-read and the owner hasn't reviewed yet. */
  answer_changes?: Array<{
    q: string;
    before: string;
    after: string;
    source?: string;
    kind: "changed" | "now-answered" | "no-longer-answered";
  }>;
  answer_changes_at?: string;
  /** Calendar month (YYYY-MM) when limit-reached notice was last recorded. */
  limit_notified_period?: string;
  /** Lightweight sales attribution counters (no visitor PII). */
  sales_clicks?: number;
  sales_carts?: number;
  sales_cart_value_cents?: number;
  sales_orders?: number;
  sales_revenue_cents?: number;
  sales_currency?: string;
  recent_carted_ids?: Array<{ id: string; price_cents: number; at: string }>;
  attributed_order_ids?: string[];
  /** Shopify orders whose cart was tagged during a chat (see revenue.ts). */
  chat_orders?: number;
  chat_revenue_cents?: number;
  attributed_orders?: Array<{ id: string; cents: number; at: string; conversation: string }>;
  /** Widget surface appearance: light (default), dark, or auto (follows OS). */
  widget_theme?: "light" | "dark" | "auto";
  /** GDPR conversation retention window in days (0 = keep indefinitely). */
  retention_days?: 0 | 30 | 90 | 365;
  /** Timestamp when Shopify real-time webhooks were last registered. */
  shopify_webhooks_registered_at?: string;
  /** Shoppers waiting for a sold-out product (lead id holds their email, so erasure removes it). */
  restock?: RestockWatch[];
  /** Slack or Discord incoming-webhook link for new leads, bookings and missed questions. */
  alert_url?: string;
  /** Owner's one-click replies in the inbox. */
  saved_replies?: string[];
  /** Discount code offered once per visit to shoppers about to leave (the owner's own code). */
  leave_offer_code?: string;
  /** What the code gives, e.g. "10% off your first order". */
  leave_offer_text?: string;
  /** When to show the offer: when leaving (default), after 30s idle, or on the cart page. */
  leave_offer_trigger?: "leaving" | "idle" | "cart";
  /** Which pages can show the offer: all pages (default) or product pages only. */
  leave_offer_pages?: "all" | "products";
  /** Allow showing the offer on checkout or thank-you pages (off by default). */
  leave_offer_allow_checkout?: boolean;
  /** Lightweight PII-free offer nudge counters. */
  offer_shown?: number;
  offer_clicked?: number;
  offer_copied?: number;
  /** Short owner notice (holiday closure, shipping delay) shown in the chat and added to delivery answers. */
  notice?: string;
  /** Last day the notice shows (YYYY-MM-DD). No date: until the owner clears it. */
  notice_until?: string;
  /** Per-URL HTTP cache / sitemap validators for incremental crawls (capped at 500 entries). */
  page_meta?: Record<string, PageCrawlMeta>;
  /** When background reading last made progress (or was restarted). */
  crawl_tick_at?: string;
  /** MCP tool call counts (no visitor PII): total, per tool, and per UTC day (last 14 days). */
  mcp_calls_total?: number;
  mcp_calls_by_tool?: Record<string, number>;
  mcp_calls_by_day?: Record<string, number>;
};
export type PageCrawlMeta = {
  etag?: string;
  last_modified?: string;
  lastmod?: string;
  hash?: string;
};
export type RestockWatch = { lead: string; url: string; title: string; option?: string; at: string };
export type ResyncInterval = "off" | "daily" | "weekly";
export type ShopPlan = "draft" | "pro" | "growth" | "scale";
export type ChatbotTone = "friendly" | "professional" | "playful" | "concise";
export const CHATBOT_TONES: ChatbotTone[] = ["friendly", "professional", "playful", "concise"];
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
  setup?: SetupState;
  /** Owner switched the chatbot off: it takes emails instead of answering. */
  paused?: boolean;
  webhook_url?: string | null;
  webhook_secret?: string | null;
  api_key_hash?: string | null;
  api_key_prefix?: string | null;
  /** The chatbot's display name. Defaults to Mae. */
  bot_name?: string | null;
  tone?: ChatbotTone | null;
  /** When false the chatbot never asks for an email or phone. */
  leads_enabled?: boolean;
  /** When false the chatbot never offers times, visits or a booking link. */
  booking_enabled?: boolean;
  /** Opt-in: visitors can look up a Shopify order with its number and email. */
  order_lookup_enabled?: boolean;
  shopify_domain?: string | null;
  /** Reply languages. Empty means follow the visitor (auto). */
  languages?: string[];
};
/**
 * One chatbot. Stored in public.shops (one row per chatbot) and readable
 * through the public.chatbots view. The owner is the shop account.
 */
export type Chatbot = Shop;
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
  | "bot_name"
  | "leads_enabled"
  | "booking_enabled"
  | "languages"
  | "order_lookup_enabled"
> & {
  widget_theme?: "light" | "dark" | "auto";
  remember_visitors?: boolean;
  /** The owner's notice while it is in force (holiday closure, shipping delay). */
  notice?: string | null;
  /** Latest automatic self-test, shown as a "Checked" badge when nothing was made up. */
  checked?: { passed: number; total: number } | null;
};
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
  prompt?: "email" | "visit" | "handoff" | "booking" | "order" | "return";
  cards?: CatalogItem[];
  chips?: string[];
  slots?: OpenSlot[];
  ask_contact?: boolean;
  /** Similar in-stock products from the same shop, shown under a one-product answer. */
  related?: CatalogItem[];
  /** A sold-out product the shopper can ask to hear about when it is back. */
  restock?: { url: string; title: string; option?: string };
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
  /** Written by the shop owner in Studio, not the chatbot. */
  from_owner?: boolean;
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
  /** When the owner last replied in Studio; the chatbot steps aside while they are chatting. */
  owner_active_at?: string | null;
  /** The website widget (default), WhatsApp or Instagram. */
  channel?: "web" | "whatsapp" | "instagram";
  /** The visitor's id on that channel (a WhatsApp number or Instagram user id). */
  channel_user?: string | null;
  /** The cart of a shopper who chatted and agreed to be contacted (see cart-followup.ts). */
  cart?: CartSummary | null;
  cart_at?: string | null;
  cart_reminded_at?: string | null;
  converted_at?: string | null;
};
export type CartSummary = {
  platform: "shopify" | "woocommerce";
  items: Array<{ title: string; quantity: number }>;
  /** Total in minor units (cents, pence). */
  total: number | null;
  currency: string | null;
  /** The shop's own cart page, to come back to. */
  cart_url: string;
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
    bot_name: botName(s),
    leads_enabled: s.leads_enabled !== false,
    booking_enabled: s.booking_enabled !== false,
    languages: s.languages || [],
    order_lookup_enabled: s.order_lookup_enabled === true,
    widget_theme: s.setup?.widget_theme || "light",
    // Offer "remember me on this device" (the visitor still decides).
    remember_visitors: s.setup?.remember_visitors !== false,
    notice: activeNotice(s),
    checked: checkedBadge(s.setup?.trust_report),
  };
}
/** Badge numbers from the self-test: only when it ran on enough questions and made nothing up. */
export function checkedBadge(r: TrustReportSummary | undefined) {
  if (!r || r.made_up > 0 || r.total < 5) return null;
  return { passed: r.known_passed + r.unknown_passed, total: r.total };
}
export function isPro(shop: Shop | PublicShop) {
  return shop.plan === "pro";
}
export function botName(chatbot: Pick<Shop, "bot_name">) {
  return chatbot.bot_name?.trim() || "Mae";
}
