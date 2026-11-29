"use client";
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

function trackSalesEvent(shopSlug: string | undefined, kind: "product_click" | "add_to_cart") {
  if (!shopSlug || typeof window === "undefined") return;
  const payload = JSON.stringify({ kind });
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
  if (!cards.length) return null;
  return (
    <div className="catalog-block">
      <div className="catalog-row" role="list">
        {cards.map((card) => (
          <article className="catalog-card" role="listitem" key={`${card.kind}-${card.id}`}>
            <div className="catalog-card-media" aria-hidden={!card.image}>
              {card.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.image} alt="" loading="lazy" />
              ) : (
                <span className="catalog-card-fallback">{card.title.slice(0, 1)}</span>
              )}
            </div>
            <div className="catalog-card-body">
              <h3>{card.title}</h3>
              {card.variant ? <p className="catalog-variant">{card.variant}</p> : null}
              {card.price ? (
                <p
                  className="catalog-price"
                  title={`Price from the site · crawled ${crawlLabel(card.fetched_at)}`}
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
                  {shopifyCartUrl(card) ? (
                    <a
                      className="btn catalog-card-btn"
                      href={shopifyCartUrl(card)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackSalesEvent(shopSlug, "add_to_cart")}
                    >
                      Add to cart
                    </a>
                  ) : null}
                  <a
                    className={`btn ${shopifyCartUrl(card) ? "secondary " : ""}catalog-card-btn`}
                    href={card.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackSalesEvent(shopSlug, "product_click")}
                  >
                    {card.kind === "service" ? "View details" : "View product"}
                  </a>
                </div>
              )}
            </div>
          </article>
        ))}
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
