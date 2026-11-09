import Link from "next/link";
import { Brand } from "./brand";
export function SiteFooter() {
  return (
    <footer className="site-footer wrap">
      <div className="footer-top">
        <p>
          A little welcome.
          <br />A lot off your plate.
        </p>
        <nav aria-label="Footer navigation">
          <Link href="/how">How it works</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/example">Try a clerk</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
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
