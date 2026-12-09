import Link from "next/link";

/** `compact` leaves out the big wordmark, for short pages where it would outweigh the page. */
export function SiteFooter({ compact = false }: { compact?: boolean } = {}) {
  return (
    <footer className={`site-footer wrap${compact ? " is-compact" : ""}`}>
      <div className="footer-top">
        <div className="footer-lead">
          <p>
            Answers from your own pages, nothing else.
          </p>
          <p className="footer-lead-copy">
            Welcly turns the pages you already published into a chatbot for
            your shop. Answers from your own words, one line to install, and an
            email to you when a person should take over.
          </p>
        </div>
        <nav aria-label="Footer navigation">
          <div>
            <p className="small muted">Product</p>
            <Link href="/#how">How it works</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/install">Add it to your website</Link>
            <Link href="/grader">Store trust grader</Link>
            <Link href="/ai-check">Can ChatGPT find your shop?</Link>
            <Link href="/docs/api">API &amp; Webhooks</Link>
            <Link href="/vs/shopify-inbox">Welcly vs Shopify Inbox</Link>
            <Link href="/vs/chatbase">Welcly vs Chatbase</Link>
            <Link href="/vs/tidio">Welcly vs Tidio</Link>
            <Link href="/vs/gorgias">Welcly vs Gorgias</Link>
            <Link href="/vs/intercom-fin">Welcly vs Intercom Fin</Link>
            <Link href="/example">Sample shop</Link>
            <Link href="/changelog">Changelog</Link>
            <Link href="/status">Status</Link>
            <Link href="/accuracy">Accuracy</Link>
          </div>
          <div>
            <p className="small muted">For</p>
            <Link href="/for/salons">Salons and spas</Link>
            <Link href="/for/cafes">Cafés</Link>
            <Link href="/for/clinics">Clinics</Link>
            <Link href="/for/boutiques">Boutiques</Link>
            <Link href="/for/studios">Studios</Link>
          </div>
          <div>
            <p className="small muted">Company</p>
            <Link href="/about">About</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/dpa">GDPR DPA</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/login">Your chatbot</Link>
          </div>
        </nav>
      </div>
      {compact ? null : (
        <p className="footer-word" aria-hidden="true">
          Welcly
        </p>
      )}
      <div className="footer-bottom">
        <span>Made for the people behind the shop.</span>
        <span>© {new Date().getFullYear()} Welcly</span>
      </div>
    </footer>
  );
}
