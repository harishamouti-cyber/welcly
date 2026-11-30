import type { CatalogItem, Shop, ShopBrand, SourcePage } from "./types";

/** The fictional sample business used by the homepage scene, /example and the demo pages. */
export const DEMO_NAME = "Northbank Coffee";
export const DEMO_SLUG = "northbank-coffee";
export const DEMO_SITE_URL = "https://northbank.example";

export const demoBrand: ShopBrand = {
  logo_url: null,
  brand_color: "#2438A8",
  brand_font: "Newsreader",
};

export const demoCatalog: CatalogItem[] = [
  {
    id: "northbank-espresso",
    kind: "product",
    title: "House espresso",
    url: "/demo-shop",
    image: "/demo/house-espresso.svg",
    price: "£9.50",
    price_raw: "9.50",
    variant: "250g · Whole bean",
    description: "Chocolate and toasted hazelnut. Roasted to order.",
    fetched_at: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "northbank-mug",
    kind: "product",
    title: "Enamel mug",
    url: "/demo-shop",
    image: "/demo/enamel-mug.svg",
    price: "£14.00",
    price_raw: "14.00",
    variant: "350ml · Navy",
    description: "Enamel mug with a brass rim. Dishwasher safe.",
    fetched_at: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "northbank-visit",
    kind: "service",
    title: "Café visit",
    url: "/demo-shop/visit",
    image: null,
    price: null,
    price_raw: null,
    variant: "Tuesday to Sunday · 8 to 4",
    description: "Come by the café for a coffee at the bar.",
    fetched_at: "2026-11-01T00:00:00.000Z",
  },
];

export const demoShop: Shop = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: DEMO_SLUG,
  name: DEMO_NAME,
  site_url: DEMO_SITE_URL,
  greeting: `Hello, welcome to ${DEMO_NAME}. What can I help you find?`,
  unknown_reply:
    "I'm not sure about that one, and I don't want to give you wrong information. Would you like me to pass your question to the team? Just leave your email.",
  brand_color: "#2438A8",
  visits_enabled: false,
  notify_email: null,
  owner_id: null,
  claim_hash: null,
  created_at: "2026-11-01T00:00:00.000Z",
  message_count: 0,
  message_period: "2026-11",
  crawl_status: "ready",
  crawl_pages_done: 3,
  crawl_pages_total: 3,
  crawl_error: null,
  crawl_token: null,
  crawl_queue: [],
  logo_url: null,
  brand_font: "Newsreader",
  brand_locked: false,
  catalog: demoCatalog,
  catalog_fetched_at: "2026-11-01T00:00:00.000Z",
};
export const demoPages: SourcePage[] = [
  {
    id: "00000000-0000-4000-8000-000000000011",
    shop_id: demoShop.id,
    url: "/demo-shop",
    title: DEMO_NAME,
    text: "Northbank Coffee is a fictional small-batch coffee roaster and café. We roast twice a week and sell beans, enamel mugs and brewing gear. Our enamel mugs are dishwasher safe. Every bag is roasted to order, so beans ship within two days of roasting.",
    fetched_at: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000012",
    shop_id: demoShop.id,
    url: "/demo-shop/shipping",
    title: "Shipping & returns",
    text: "We ship across the United Kingdom and to Canada. UK delivery costs £3.95 and is free on orders over £35. Delivery to Canada costs £12 and usually takes 7 to 10 working days. Coffee is packed in recyclable bags. Unopened bags can be returned within 30 days of delivery. Email us before returning an item. Original shipping fees are not refundable.",
    fetched_at: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000013",
    shop_id: demoShop.id,
    url: "/demo-shop/visit",
    title: "Visit the café",
    text: "Our café is open Tuesday to Sunday, 8am to 4pm. We are closed on Monday. Dogs are welcome in the café. Oat and almond milk cost nothing extra. For questions about a specific coffee, leave your email and the team will get back to you.",
    fetched_at: "2026-11-01T00:00:00.000Z",
  },
];
