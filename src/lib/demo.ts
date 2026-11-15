import type { Shop, SourcePage } from "./types";
export const demoShop: Shop = {
  id: "00000000-0000-4000-8000-000000000001",
  slug: "the-stillroom",
  name: "The Stillroom",
  site_url: "https://stillroom.example",
  greeting: "Hello, welcome to The Stillroom. What can I help you find?",
  unknown_reply:
    "I don’t know from our website. Leave your email and the shop can follow up.",
  brand_color: "#000000",
  visits_enabled: false,
  notify_email: null,
  owner_id: null,
  claim_hash: null,
  created_at: "2026-11-01T00:00:00.000Z",
  message_count: 0,
  message_period: "2026-11",
};
export const demoPages: SourcePage[] = [
  {
    id: "00000000-0000-4000-8000-000000000011",
    shop_id: demoShop.id,
    url: "/demo-shop",
    title: "The Stillroom",
    text: "The Stillroom is a fictional independent shop for everyday objects. We carry hand-thrown ceramics, linen tableware and useful things made slowly. Our stoneware mugs are dishwasher safe. Each piece is made by hand, so small variations are part of its character.",
    fetched_at: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000012",
    shop_id: demoShop.id,
    url: "/demo-shop/shipping",
    title: "Shipping & returns",
    text: "We ship across the United Kingdom and to Canada. UK delivery costs £4.50 and is free on orders over £60. Delivery to Canada costs £12 and usually takes 7 to 10 working days. We pack ceramics carefully in recyclable materials. Unused items can be returned within 30 days of delivery. Email the shop before returning an item. Original shipping fees are not refundable.",
    fetched_at: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000013",
    shop_id: demoShop.id,
    url: "/demo-shop/visit",
    title: "Visit the shop",
    text: "Our sample shop is open Tuesday to Saturday, 10am to 6pm. We are closed on Sunday and Monday. Dogs are welcome in the shop. For questions about a specific piece, leave your email and a member of the shop will get back to you.",
    fetched_at: "2026-11-01T00:00:00.000Z",
  },
];
