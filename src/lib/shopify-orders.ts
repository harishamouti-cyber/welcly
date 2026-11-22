/**
 * Read-only Shopify order lookup for the chatbot.
 *
 * A visitor gives an order number AND the email on the order. Both must match before anything
 * about the order is shown; a wrong pair gets the same reply as a missing order, so the lookup
 * can't be used to discover orders or emails. Uses an Admin API token the owner created
 * (scope read_orders) and stored encrypted; it never reaches the browser.
 */
export const SHOPIFY_API_VERSION = process.env.SHOPIFY_API_VERSION || "2026-07";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export const NOT_FOUND_REPLY =
  "I couldn’t find an order with that number and email. Check both match your confirmation email, or leave your email and the shop will look into it.";

/** "#1001", "1001", "order 1001" → "1001". Null when there is no order number. */
export function normalizeOrderNumber(input: string) {
  const digits = input.match(/\d{3,12}/)?.[0];
  return digits || null;
}

/** "rankpilot-xk8wrvgu.myshopify.com" or a full URL → the myshopify host, else null. */
export function normalizeShopDomain(input: string) {
  const host = input.trim().toLowerCase().replace(/^https?:\/\//, "").split(/[/?#]/)[0];
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(host) ? host : null;
}

async function admin<T>(
  domain: string,
  token: string,
  query: string,
  variables: Record<string, unknown>,
  fetchImpl: FetchLike,
): Promise<T> {
  const response = await fetchImpl(`https://${domain}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": token },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 401 || response.status === 403)
    throw Object.assign(new Error("Shopify rejected the token."), { code: "auth" });
  if (!response.ok) throw new Error(`Shopify returned ${response.status}.`);
  const json = (await response.json()) as { data?: T; errors?: { message: string }[] };
  if (json.errors?.length) {
    const msg = json.errors.map((e) => e.message).join("; ");
    if (/access denied|read_orders|scope/i.test(msg))
      throw Object.assign(new Error("The token needs the read_orders scope."), { code: "scope" });
    throw new Error(msg);
  }
  return json.data as T;
}

/** Checks a token works and can read orders. Returns the store name. */
export async function verifyShopifyConnection(
  domain: string,
  token: string,
  fetchImpl: FetchLike = fetch,
) {
  const data = await admin<{ shop: { name: string }; orders: { nodes: unknown[] } }>(
    domain,
    token,
    "query { shop { name } orders(first: 1) { nodes { id } } }",
    {},
    fetchImpl,
  );
  return data.shop.name;
}

type OrderNode = {
  name: string;
  email: string | null;
  createdAt: string;
  cancelledAt: string | null;
  displayFinancialStatus: string | null;
  displayFulfillmentStatus: string | null;
  fulfillments: {
    displayStatus: string | null;
    trackingInfo: { company: string | null; number: string | null; url: string | null }[];
  }[];
};

const ORDER_QUERY = `query ($q: String!) {
  orders(first: 5, query: $q) {
    nodes {
      name email createdAt cancelledAt displayFinancialStatus displayFulfillmentStatus
      fulfillments(first: 5) { displayStatus trackingInfo(first: 3) { company number url } }
    }
  }
}`;

const words = (s: string | null) => (s || "").toLowerCase().replace(/_/g, " ");

/** Plain sentence about an order the visitor proved is theirs. */
export function describeOrder(order: OrderNode) {
  const date = new Date(order.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  if (order.cancelledAt) return `Order ${order.name}, placed ${date}, was cancelled.`;
  const tracking = order.fulfillments.flatMap((f) => f.trackingInfo).find((t) => t.number || t.url);
  const fulfil = words(order.displayFulfillmentStatus);
  const delivered = order.fulfillments.some((f) => /delivered/i.test(f.displayStatus || ""));
  const state = delivered
    ? "has been delivered"
    : /^fulfilled/.test(fulfil)
      ? "has shipped"
      : /partially/.test(fulfil)
        ? "has partly shipped"
        : /in progress|scheduled|on hold/.test(fulfil)
          ? "is being prepared"
          : "is confirmed and not shipped yet";
  const lines = [`Order ${order.name}, placed ${date}, ${state}.`];
  if (tracking)
    lines.push(
      `Tracking${tracking.company ? ` with ${tracking.company}` : ""}: ${tracking.number || ""}${tracking.url ? ` ${tracking.url}` : ""}`.trim(),
    );
  if (/refunded|partially refunded/.test(words(order.displayFinancialStatus)))
    lines.push(`Payment: ${words(order.displayFinancialStatus)}.`);
  return lines.join("\n");
}

export async function lookupOrder(input: {
  domain: string;
  token: string;
  orderNumber: string;
  email: string;
  fetchImpl?: FetchLike;
}): Promise<{ found: true; reply: string } | { found: false; reply: string }> {
  const number = normalizeOrderNumber(input.orderNumber);
  const email = input.email.trim().toLowerCase();
  if (!number || !email.includes("@")) return { found: false, reply: NOT_FOUND_REPLY };
  const data = await admin<{ orders: { nodes: OrderNode[] } }>(
    input.domain,
    input.token,
    ORDER_QUERY,
    { q: `name:${number}` },
    input.fetchImpl || fetch,
  );
  const order = data.orders.nodes.find(
    (o) =>
      normalizeOrderNumber(o.name) === number && (o.email || "").trim().toLowerCase() === email,
  );
  return order ? { found: true, reply: describeOrder(order) } : { found: false, reply: NOT_FOUND_REPLY };
}
