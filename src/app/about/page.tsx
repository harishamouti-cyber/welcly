import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { MarketingMotion } from "@/components/marketing-motion";
import { COMPANY, FOUNDER } from "@/content/about";

export const metadata: Metadata = {
  alternates: { canonical: "/about" },
  title: "About",
  description:
    "Welcly builds one product: a chatbot that answers customers from a business's own website, and says so when the site doesn't.",
};

const FACTS = [
  {
    title: "Built from your website",
    body: "Paste your address and Welcly reads your public pages. There is nothing to write and no conversation to design.",
  },
  {
    title: "It doesn’t make things up",
    body: "Every answer comes from your pages and links to the sentence it used. When your site doesn’t say, it says so and takes the visitor’s email for you.",
  },
  {
    title: "Made for small businesses",
    body: "Shops, cafés, clinics and studios: places where the owner answers the same questions every day and can’t staff a live chat.",
  },
];

const PROMISES = [
  "We only read public pages on the website you give us.",
  "Your chatbot answers only from your pages and what you add yourself.",
  "You can delete a chatbot, or your whole account, at any time.",
  "The prices on our pricing page are the prices.",
];

export default function About() {
  const hasFounder = Boolean(FOUNDER.name.trim());
  const showReminder = !hasFounder && process.env.NODE_ENV === "development";
  const links = Object.entries(FOUNDER.links).filter(([, url]) => url.trim());
  return (
    <div className="h2">
      <SiteHeader />
      <main id="main">
        <section className="page-hero">
          <div>
            <h1 data-hero>About Welcly</h1>
            <p>
              Welcly is a small software company{COMPANY.founded ? `, started in ${COMPANY.founded}` : ""}. We
              build one product: a chatbot that answers your customers from your own website.
            </p>
          </div>
        </section>

        <section className="band is-tight" aria-labelledby="what-title">
          <div className="band-head">
            <h2 id="what-title">What we build</h2>
          </div>
          <div className="about-facts">
            {FACTS.map((f) => (
              <div key={f.title}>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        {hasFounder ? (
          <section className="band is-tight" aria-labelledby="team-title">
            <div className="band-head">
              <h2 id="team-title">Who builds it</h2>
            </div>
            <div className="about-founder">
              {FOUNDER.photo ? (
                <Image
                  src={FOUNDER.photo}
                  alt={`${FOUNDER.name}, ${FOUNDER.role} of Welcly`}
                  width={480}
                  height={480}
                  className="about-photo"
                />
              ) : null}
              <div>
                <p className="about-name">{FOUNDER.name}</p>
                <p className="about-role">
                  {FOUNDER.role}
                  {FOUNDER.location ? `, ${FOUNDER.location}` : ""}
                </p>
                {FOUNDER.story.map((paragraph, i) => (
                  <p key={i} className="about-story">
                    {paragraph}
                  </p>
                ))}
                {links.length ? (
                  <ul className="about-links">
                    {links.map(([label, url]) => (
                      <li key={label}>
                        <a href={url} target="_blank" rel="noopener noreferrer me">
                          {label === "x" ? "X" : label === "linkedin" ? "LinkedIn" : "GitHub"}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          </section>
        ) : showReminder ? (
          <section className="band is-tight">
            <p className="about-reminder">
              Development only: the founder section is hidden until you fill in{" "}
              <code>src/content/about.ts</code> with your name, photo and story, in your own words.
            </p>
          </section>
        ) : null}

        <section className="band is-tight" aria-labelledby="promise-title">
          <div className="band-head">
            <h2 id="promise-title">What we promise</h2>
          </div>
          <ul className="about-promises">
            {PROMISES.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>

        {COMPANY.email ? (
          <section className="band is-tight" aria-labelledby="contact-title">
            <div className="band-head">
              <h2 id="contact-title">Talk to us</h2>
              <p>
                Questions, a bug, or an idea: write to{" "}
                <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>. A person reads every email.
              </p>
            </div>
          </section>
        ) : null}

        <section className="closing" aria-labelledby="closing-title">
          <div className="closing-copy">
            <h2 id="closing-title">See what your website already knows.</h2>
            <Link className="btn-h is-light" href="/#shop-url">
              Create your chatbot
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </div>
  );
}
