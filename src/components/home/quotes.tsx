import { TESTIMONIALS } from "@/lib/testimonials";

/** Renders only when there are real, permitted quotes in src/lib/testimonials.ts. */
export function Quotes() {
  if (TESTIMONIALS.length === 0) return null;
  return (
    <section className="band quotes" aria-labelledby="quotes-title">
      <div className="band-head">
        <h2 id="quotes-title">What owners say</h2>
      </div>
      <ul className="quote-list">
        {TESTIMONIALS.map((t) => (
          <li key={t.name + t.business}>
            <blockquote>
              <p>“{t.quote}”</p>
            </blockquote>
            <p className="quote-by">
              {t.name},{" "}
              {t.url ? (
                <a href={t.url} rel="noopener noreferrer" target="_blank">
                  {t.business}
                </a>
              ) : (
                t.business
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
