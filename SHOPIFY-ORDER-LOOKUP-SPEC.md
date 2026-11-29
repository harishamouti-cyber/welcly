# Shopify Order Lookup — Product & Security Spec

Status: Spec (v1 read-only token flow already scaffolded in `src/lib/shopify-orders.ts`, `src/lib/secrets.ts`, and `src/components/order-lookup-panel.tsx`; this spec defines the full merchant-ready experience and security contract).

## 1. Goal
Let shoppers ask *"Where is my order?"* in a shop's Welcly chatbot and get an exact, real-time order status and tracking link from Shopify — while upholding Welcly's core rule: **only state verified facts, never guess, and never leak another customer's order data**.

## 2. How a shop owner connects their Shopify store
### Phase A (Already scaffolded — Custom App Admin Token)
1. In Welcly Studio → Settings → Order status, the owner enters their `*.myshopify.com` domain and a read-only Shopify Admin API token scoped strictly to `read_orders`.
2. Welcly validates the domain (`normalizeShopDomain`) and encrypts the token at rest using AES-256-GCM with `WELCLY_SECRET_KEY` (`src/lib/secrets.ts`) before saving. In production, saving without `WELCLY_SECRET_KEY` is refused.
3. The owner toggles **Order lookup** on or off at any time, and can disconnect (deleting the encrypted token immediately).

### Phase B (Recommended next — One-Click Shopify OAuth App)
1. Owner clicks **Connect Shopify** in Studio → redirected to Shopify OAuth requesting minimal read-only scope: `read_orders`.
2. Callback verifies Shopify HMAC signature and `state` nonce, exchanges the code for an offline access token, encrypts it with `WELCLY_SECRET_KEY`, and enables order lookup.
3. Uninstall webhook (`app/uninstalled`) immediately revokes and deletes the stored token.

## 3. How the customer proves it is their order
1. When a shopper asks an order-status question (*"where is my order"*, *"track my order"*, *"order #1042"*) and `shop.order_lookup_enabled === true`, the chatbot does **not** answer from crawled pages and does **not** call the LLM. Instead it renders a compact inline form (`prompt: "order"`) asking for **both**:
   - **Order number** (normalized to digits/exact order name, e.g. `#1042` → `1042`)
   - **Email address used on the order**
2. Server-side verification (`POST /api/shops/[slug]/order-status`):
   - Queries Shopify Admin API for the exact order name (`name=#1042`).
   - Compares the submitted email against `order.email` (or `order.contact_email`) using case-insensitive, trimmed, constant-time equality.
   - An order without an email on file **never** matches.
   - A partial digit substring (e.g. `#104` vs `#1042`) **never** matches.
3. **Anti-enumeration rule**: A wrong email, a non-existent order number, and a malformed order number MUST return the **exact same generic reply** (*"I could not find an order matching that number and email. Double-check your order confirmation, or leave your email and the team can look into it."*) with identical HTTP status (`200`, `found: false`).

## 4. What the chatbot shows (strictly minimal data)
When both order number and email match, the server formats a plain-sentence response directly from Shopify's structured fields (never letting an LLM paraphrase or invent dates):
- **Order number** (e.g. `#1042`)
- **Fulfillment status** in plain English (e.g. *"Preparing to ship"*, *"Partially shipped"*, *"Shipped"*, *"Delivered"*, *"Canceled"*)
- **Financial / refund state** only when relevant (e.g. *"Refunded"* or *"Canceled"*)
- **Carrier name & tracking link** (only if Shopify returned a tracking URL/number)
- **Timestamp** of the live check

**Never returned**: shipping/billing street address, phone number, full name, payment card details, line-item prices/discounts, internal Shopify notes, or order tags.

## 5. Security, Privacy, and Rate Limits
- **Token storage**: AES-256-GCM encrypted with `WELCLY_SECRET_KEY`, stored in a server-only table/column never exposed to `anon` or client bundles.
- **No PII in logs or transcripts**: Do not log submitted order numbers, emails, or Shopify responses. Store only a redacted turn summary (`"Order status checked"`) in conversation history if needed.
- **Rate limits**:
  - Per-IP + shop: max `5` lookup attempts per 10 minutes, max `20` per hour.
  - Per-order-number lockout: after `5` failed email mismatches for the same order number within 15 minutes, temporarily return the generic "not found" message and offer team email handoff.
- **SSRF protection**: Only allow `https://<validated-handle>.myshopify.com/admin/api/<SHOPIFY_API_VERSION>/...` — never follow redirects to arbitrary hosts.
- **Timeout & graceful degradation**: 8-second timeout to Shopify; on any API error or 429, never show a raw error — offer the standard email handoff so the shop team can reply.

## 6. How it fits Welcly's "Only State Verified Facts" rule
- Order status is **deterministic server code**, not freeform LLM text: every status word and tracking URL comes verbatim from the Shopify Admin API response for that authenticated order.
- If Shopify has no tracking number yet, the chatbot states only that the order is being prepared — it **never** invents a delivery date or carrier.
- If `order_lookup_enabled` is off, the chatbot continues to honestly decline order-tracking questions and offer to pass the shopper's email to the shop team.
