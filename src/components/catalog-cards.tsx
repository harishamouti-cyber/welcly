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

export function CatalogCards({
  cards,
  chips,
  visitsEnabled,
  onChip,
  onRequestVisit,
}: {
  cards: CatalogItem[];
  chips?: string[];
  visitsEnabled?: boolean;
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
                <a
                  className="btn catalog-card-btn"
                  href={card.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {card.kind === "service" ? "View details" : "View product"}
                </a>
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
