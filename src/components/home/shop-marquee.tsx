const TYPES = [
  "Boutique",
  "Salon",
  "Clinic",
  "Cafe",
  "Studio",
  "Florist",
  "Bakery",
  "Gallery",
  "Apothecary",
  "Bookshop",
  "Tailor",
  "Jeweller",
];

export function ShopMarquee() {
  const row = [...TYPES, ...TYPES];
  return (
    <section className="shop-marquee" aria-label="Shop types Mae can welcome">
      <div className="shop-marquee-track">
        {row.map((t, i) => (
          <span key={`${t}-${i}`}>{t}</span>
        ))}
      </div>
    </section>
  );
}
