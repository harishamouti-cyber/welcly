"use client";
import { useEffect, useState } from "react";
import type { CatalogItem } from "@/lib/types";

function crawlLabel(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return "last crawl";
  }
}

/** The card as the shopper has set it: the option they picked, with its own price and stock. */
export function withChosenVariant(card: CatalogItem, chosenId?: string): CatalogItem {
  const list = card.variants || [];
  const pick = list.find((v) => v.id === chosenId) || list.find((v) => v.id === card.variant_id);
  if (!pick) return card;
  return {
    ...card,
    variant_id: pick.id,
    price: pick.price || card.price,
    available: pick.available ?? card.available,
  };
}

function shopifyCartUrl(card: CatalogItem): string | null {
  if (card.kind !== "product" || card.available === false || !card.variant_id) return null;
  if (!/^\d+$/.test(card.variant_id)) return null;
  try {
    const u = new URL(card.url);
    return `${u.origin}/cart/${card.variant_id}:1`;
  } catch {
    return null;
  }
}

/** A store's own add-to-cart link (WooCommerce), only on the same site as the product. */
function otherCartUrl(card: CatalogItem): string | null {
  if (card.kind !== "product" || card.available === false || !card.cart_url) return null;
  try {
    const cart = new URL(card.cart_url);
    const page = new URL(card.url);
    if (!/^https?:$/.test(cart.protocol)) return null;
    return cart.hostname.replace(/^www\./, "") === page.hostname.replace(/^www\./, "") ? cart.href : null;
  } catch {
    return null;
  }
}

function trackSalesEvent(
  shopSlug: string | undefined,
  kind: "product_click" | "add_to_cart",
  card?: CatalogItem,
) {
  if (!shopSlug || typeof window === "undefined") return;
  const payload = JSON.stringify({
    kind,
    product_id: card?.id,
    price_raw: card?.price_raw || undefined,
    price_label: card?.price || undefined,
  });
  const endpoint = `/api/shops/${shopSlug}/events`;
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(endpoint, new Blob([payload], { type: "application/json" }));
      return;
    }
  } catch {
    /* fall back to fetch */
  }
  void fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
    keepalive: true,
  }).catch(() => {});
}

export function CatalogCards({
  cards,
  chips,
  visitsEnabled,
  shopSlug,
  onChip,
  onRequestVisit,
}: {
  cards: CatalogItem[];
  chips?: string[];
  visitsEnabled?: boolean;
  shopSlug?: string;
  onChip?: (text: string) => void;
  onRequestVisit?: () => void;
}) {
  const [cartState, setCartState] = useState<
    Record<string, "adding" | "added" | "fallback">
  >({});
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [chosen, setChosen] = useState<Record<string, string>>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onMsg = (ev: MessageEvent) => {
      const res = ev.data?.welclyCartResult;
      if (!res || typeof res.variantId !== "string") return;
      const vid = res.variantId;
      if (res.ok) {
        setCartState((prev) => ({ ...prev, [vid]: "added" }));
      } else {
        setCartState((prev) => ({ ...prev, [vid]: "fallback" }));
        const match = cards.find((c) => c.variant_id === vid || c.variants?.some((v) => v.id === vid));
        const fallback = match ? shopifyCartUrl({ ...match, variant_id: vid, available: true }) : null;
        if (fallback) window.open(fallback, "_blank", "noopener,noreferrer");
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [cards]);

  if (!cards.length) return null;

  function handleAddToCart(card: CatalogItem, e: React.MouseEvent<HTMLAnchorElement>) {
    trackSalesEvent(shopSlug, "add_to_cart", card);
    const vid = card.variant_id;
    if (!vid || typeof window === "undefined") return;
    // When embedded in a storefront iframe, try in-page Shopify AJAX /cart/add.js first.
    if (window.parent && window.parent !== window) {
      e.preventDefault();
      setCartState((prev) => ({ ...prev, [vid]: "adding" }));
      window.parent.postMessage(
        { welclyAddToCart: { variantId: vid, fallbackUrl: shopifyCartUrl(card) } },
        "*",
      );
      window.setTimeout(() => {
        setCartState((prev) => {
          if (prev[vid] !== "adding") return prev;
          const fallback = shopifyCartUrl(card);
          if (fallback) window.open(fallback, "_blank", "noopener,noreferrer");
          return { ...prev, [vid]: "fallback" };
        });
      }, 2200);
    }
  }

  return (
    <div className="catalog-block">
      <div className="catalog-row" role="list">
        {cards.map((base) => {
          const cardKey = `${base.kind}-${base.id}`;
          const card = withChosenVariant(base, chosen[cardKey]);
          const options = base.kind === "product" ? base.variants || [] : [];
          const pickedSoldOut = options.length > 0 && card.available === false && base.available !== false;
          const cartUrl = shopifyCartUrl(card) || otherCartUrl(card);
          const state = card.variant_id ? cartState[card.variant_id] : undefined;
          const hasValidImage = Boolean(card.image && !brokenImages[cardKey]);
          const stockBadge =
            card.kind === "product" &&
            card.available !== undefined &&
            card.available !== null ? (
              <span
                className={`catalog-stock-badge${card.available ? "" : " out"}${hasValidImage ? "" : " inline"}`}
              >
                {card.available ? "In stock" : "Sold out"}
              </span>
            ) : null;
          return (
            <article className="catalog-card" role="listitem" key={cardKey}>
              {hasValidImage ? (
                <div className="catalog-card-media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={card.image!}
                    alt={card.title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenImages((prev) =>
                        prev[cardKey] ? prev : { ...prev, [cardKey]: true },
                      )
                    }
                    ref={(img) => {
                      if (img?.complete && img.naturalWidth === 0 && !brokenImages[cardKey]) {
                        queueMicrotask(() =>
                          setBrokenImages((prev) =>
                            prev[cardKey] ? prev : { ...prev, [cardKey]: true },
                          ),
                        );
                      }
                    }}
                  />
                  {stockBadge}
                </div>
              ) : null}
              <div className="catalog-card-body">
                {!hasValidImage ? stockBadge : null}
                <h3>{card.title}</h3>
                {options.length ? (
                  <div className="catalog-options" role="radiogroup" aria-label={`Options for ${card.title}`}>
                    {options.map((v) => {
                      const on = v.id === card.variant_id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          className={`catalog-option${on ? " is-on" : ""}${v.available === false ? " is-out" : ""}`}
                          title={v.available === false ? `${v.title}: sold out` : v.title}
                          onClick={() => setChosen((prev) => ({ ...prev, [cardKey]: v.id }))}
                        >
                          {v.title}
                        </button>
                      );
                    })}
                  </div>
                ) : card.variant ? (
                  <p className="catalog-variant">{card.variant}</p>
                ) : null}
                {card.price ? (
                  <p
                    className="catalog-price"
                    title={`Price from the site, checked ${crawlLabel(card.fetched_at)}`}
                  >
                    {card.price}
                    <span> from the site</span>
                  </p>
                ) : (
                  <p className="catalog-price muted">Ask the shop for pricing</p>
                )}
                {card.kind === "service" && visitsEnabled ? (
                  <button
                    type="button"
                    className="btn catalog-card-btn"
                    onClick={onRequestVisit}
                  >
                    Request a visit
                  </button>
                ) : (
                  <div className="catalog-card-actions">
                    {pickedSoldOut ? (
                      <button type="button" className="btn catalog-card-btn" disabled>
                        Sold out in this option
                      </button>
                    ) : null}
                    {cartUrl ? (
                      <a
                        className={`btn catalog-card-btn${state === "added" ? " added" : ""}`}
                        href={cartUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => handleAddToCart(card, e)}
                      >
                        {state === "adding"
                          ? "Adding…"
                          : state === "added"
                            ? "Added to cart"
                            : "Add to cart"}
                      </a>
                    ) : null}
                    <a
                      className={`btn ${cartUrl ? "secondary " : ""}catalog-card-btn`}
                      href={card.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackSalesEvent(shopSlug, "product_click", card)}
                    >
                      {card.kind === "service" ? "View details" : "View product"}
                    </a>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {chips?.length ? (
        <div className="catalog-chips" aria-label="Quick replies">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                if (chip === "Request a visit") onRequestVisit?.();
                else onChip?.(chip);
              }}
            >
              {chip}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
