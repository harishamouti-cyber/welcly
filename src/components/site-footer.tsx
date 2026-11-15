import Link from "next/link";
import { Arrow, Brand } from "./brand";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/how", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/example", label: "Try a clerk" },
      { href: "/#oneline-heading", label: "One line install" },
    ],
  },
  {
    title: "On the counter",
    links: [
      { href: "/#day-heading", label: "A day at the counter" },
      { href: "/#places-heading", label: "Where it sits" },
      { href: "/#versus-heading", label: "Clerk vs chatbot" },
    ],
  },
  {
    title: "Your shop",
    links: [
      { href: "/#shop-url", label: "Create a clerk" },
      { href: "/login", label: "Sign in" },
    ],
  },
  {
    title: "The small print",
    links: [
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

// What the clerk will and won't do — the product rules, said plainly.
const PROMISES = [
  "Answers only from your shop’s public pages.",
  "Says “I don’t know” when the pages don’t say.",
  "Passes the visitor’s email to you, not to a bot.",
];

export function SiteFooter() {
  return (
    <footer className="site-footer wrap">
      <div className="footer-top">
        <div className="footer-intro">
          <p className="footer-line">
            A little welcome.
            <br />A lot off your plate.
          </p>
          <ul className="footer-promises" aria-label="What the clerk promises">
            {PROMISES.map((p) => (
              <li key={p}>
                <span className="status-dot" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
          <Link className="text-link" href="/#shop-url">
            Paste your shop link
            <Arrow />
          </Link>
        </div>
        <nav className="footer-cols" aria-label="Footer navigation">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h2 className="footer-k">{col.title}</h2>
              <ul>
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <Brand large />
      <div className="footer-bottom">
        <span>Made for the people behind the shop.</span>
        <a href="#main" className="footer-top-link">
          Back to top
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 20V5m-6 6 6-6 6 6"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>
        <span>© {new Date().getFullYear()} Welcly</span>
      </div>
    </footer>
  );
}
