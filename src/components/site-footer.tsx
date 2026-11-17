import Link from "next/link";
import { Brand } from "./brand";

export function SiteFooter() {
  return (
    <footer className="site-footer wrap">
      <div className="footer-top">
        <div className="footer-lead">
          <p>
            A little welcome.
            <br />A lot off your plate.
          </p>
          <p className="footer-lead-copy">
            Welcly turns the pages you already published into Mae — a quiet
            welcome for your shop. Grounded answers, one embed, emails when a
            person should take over.
          </p>
        </div>
        <nav aria-label="Footer navigation">
          <div>
            <p className="small muted">Product</p>
            <Link href="/how">How it works</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/example">Try Mae</Link>
            <Link href="/changelog">Changelog</Link>
          </div>
          <div>
            <p className="small muted">Company</p>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/login">Your chatbot</Link>
          </div>
        </nav>
      </div>
      <Brand large />
      <div className="footer-bottom">
        <span>Made for the people behind the shop.</span>
        <span>© {new Date().getFullYear()} Welcly</span>
      </div>
    </footer>
  );
}
