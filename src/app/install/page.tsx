import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { INSTALL_GUIDES } from "@/lib/install-guides";

export const metadata: Metadata = {
  alternates: { canonical: "/install" },
  title: "Add Welcly to your website",
  description:
    "One line, pasted once: step-by-step for Shopify, WooCommerce and WordPress, Wix, Squarespace, Webflow, BigCommerce and any other website.",
};

const LINE = `<script src="https://welcly.vercel.app/embed.js" data-chatbot="your-chatbot" defer></script>`;

export default function Install() {
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <h1 data-hero>One line. Pasted once.</h1>
          <p>
            Your chatbot lives on your site through one line of code. Here is exactly where it goes
            on each website builder. It takes about two minutes, and you can check it worked from
            your Studio.
          </p>
        </section>

        <section className="band is-tight install-guides" aria-labelledby="install-line-title">
          <div className="band-head">
            <h2 id="install-line-title">The line</h2>
            <p>
              Yours has your chatbot&apos;s name in it instead of <code>your-chatbot</code>. Copy it
              from Put it on your site in your Studio.
            </p>
          </div>
          <pre className="install-line">
            <code>{LINE}</code>
          </pre>
          <nav className="install-jump" aria-label="Website builders">
            {INSTALL_GUIDES.map((g) => (
              <a key={g.id} href={`#${g.id}`}>
                {g.name}
              </a>
            ))}
          </nav>
        </section>

        {INSTALL_GUIDES.map((g) => (
          <section key={g.id} id={g.id} className="band is-tight install-guide" aria-labelledby={`${g.id}-title`}>
            <div className="band-head">
              <h2 id={`${g.id}-title`}>{g.name}</h2>
              {g.needs ? <p>Needs: {g.needs}</p> : null}
            </div>
            <ol className="install-steps">
              {g.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            {g.tip ? <p className="install-tip">{g.tip}</p> : null}
          </section>
        ))}

        <section className="closing" aria-labelledby="install-closing-title">
          <h2 id="install-closing-title">No chatbot yet? Paste your website first.</h2>
          <Link className="btn-h is-brass" href="/#shop-url">
            Create your chatbot
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
