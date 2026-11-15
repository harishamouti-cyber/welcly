import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CreateClerk } from "@/components/create-clerk";
import { ChapterStory } from "@/components/chapter-story";
import { QuestionMarquee } from "@/components/question-marquee";
import { PlaceSwitch } from "@/components/place-switch";
import { MarketingMotion } from "@/components/marketing-motion";
import { HeroChat } from "@/components/hero-chat";
import { Arrow, Mark } from "@/components/brand";
export const metadata: Metadata = { alternates: { canonical: "/" } };
const CODE: [string, string][] = [
  ["c-tag", "<script"],
  ["", " "],
  ["c-attr", "src"],
  ["", "="],
  ["c-str", '"https://welcly.com/embed.js"'],
  ["", "\n        "],
  ["c-attr", "data-shop"],
  ["", "="],
  ["c-str", '"your-shop"'],
  ["c-tag", "></script>"],
];
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="hero wrap">
          <div className="hero-top">
            <div className="hero-left">
              <h1 data-hero>
                Your shop,
                <br />
                ready to answer.
              </h1>
              <div className="hero-copy">
                <span className="hero-note">
                  <span className="status-dot" />
                  For the people behind the shop
                </span>
                <p>
                  Paste your website. Welcly reads those pages and becomes a
                  clerk that can greet visitors, answer from your own words, and
                  take an email when it should not guess.
                </p>
              </div>
              <div className="hero-form" data-hero-form>
                <CreateClerk />
                <p className="hero-reassurance">
                  <span aria-hidden="true">↳</span>Your website already knows
                  the answers.
                </p>
              </div>
            </div>
            <HeroChat />
          </div>
        </section>
        <ChapterStory />
        <section className="day wrap" data-day aria-labelledby="day-heading">
          <div className="day-intro" data-reveal>
            <p className="small muted">A day at the counter</p>
            <h2 id="day-heading" data-heading-reveal>
              It gets better
              <br />
              every time you answer.
            </h2>
          </div>
          <div className="day-line" aria-hidden="true">
            <span />
          </div>
          <ol className="day-track">
            <li>
              <time>
                <span>09:12</span>
              </time>
              <p className="day-what">A visitor asks. Your page answers.</p>
              <div className="day-card">
                <p className="day-q">Do you ship to Canada?</p>
                <p className="day-a">
                  We ship across the United Kingdom and to Canada.
                  <span>Shipping</span>
                </p>
              </div>
            </li>
            <li>
              <time>
                <span>13:40</span>
              </time>
              <p className="day-what">It doesn’t know, so it says so.</p>
              <div className="day-card">
                <p className="day-q">Can you engrave a mug?</p>
                <p className="day-a">
                  I don’t know from the shop’s pages.
                  <span>Email left: visitor@example.com</span>
                </p>
              </div>
            </li>
            <li>
              <time>
                <span>18:05</span>
              </time>
              <p className="day-what">You add the answer in a line.</p>
              <div className="day-card day-note">
                <p className="day-label">Add an answer</p>
                <p className="day-typed">We engrave mugs for £6 each.</p>
              </div>
            </li>
            <li>
              <time>
                <span>09:03</span>
              </time>
              <p className="day-what">Next morning, it knows.</p>
              <div className="day-card">
                <p className="day-q">Can you engrave a mug?</p>
                <p className="day-a">
                  <i className="day-hl" aria-hidden="true" />
                  We engrave mugs for £6 each.
                  <span>Owner notes</span>
                </p>
              </div>
            </li>
          </ol>
        </section>
        <QuestionMarquee />
        <section className="places wrap" aria-labelledby="places-heading">
          <div>
            <p className="small muted">Any shop with a public website.</p>
            <h2 id="places-heading" data-heading-reveal>
              It already knows
              <br />
              who it is for.
            </h2>
          </div>
          <PlaceSwitch />
        </section>
        <section className="oneline wrap" aria-labelledby="oneline-heading">
          <div className="oneline-copy" data-reveal>
            <p className="small muted">Putting it on your site</p>
            <h2 id="oneline-heading" data-heading-reveal>
              One line.
              <br />
              That’s the install.
            </h2>
            <p>
              Paste it before the closing body tag, or just share the link. No
              plugin, no app store, no developer.
            </p>
            <Link className="text-link" href="/how">
              A closer look
              <Arrow diagonal />
            </Link>
          </div>
          <div className="oneline-demo" data-reveal>
            <pre className="oneline-code">
              <code>
                {CODE.map(([cls, text], i) => (
                  <span className={cls || undefined} key={i}>
                    {[...text].map((c, j) => (
                      <span className="oc" key={j}>
                        {c}
                      </span>
                    ))}
                  </span>
                ))}
              </code>
            </pre>
            <div className="oneline-site" aria-hidden="true">
              <div className="oneline-bar">
                <i />
                <i />
                <i />
                <span>your-shop.com</span>
              </div>
              <div className="oneline-page">
                <span className="l l1" />
                <span className="l l2" />
                <span className="l l3" />
                <span className="l l4" />
                <p className="oneline-bubble">Do you ship to Canada?</p>
                <div className="oneline-launcher">
                  <Mark inverse />
                  Ask the shop
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="versus wrap" data-versus aria-labelledby="versus-heading">
          <div className="versus-intro">
            <p className="small muted">The difference</p>
            <h2 id="versus-heading" data-heading-reveal>A clerk, not a chatbot.</h2>
          </div>
          <div className="versus-grid">
            <div className="versus-head" aria-hidden="true">
              <span />
              <span>A generic AI chatbot</span>
              <span className="versus-us-label">Welcly</span>
            </div>
            {[
              {
                dim: "Where answers come from",
                them: "A model guessing to fill the gaps",
                us: "Only the pages you published",
              },
              {
                dim: "When it isn’t sure",
                them: "Invents a plausible-sounding answer",
                us: "Says “I don’t know” and takes an email",
              },
              {
                dim: "Setup",
                them: "Pick models, build flows, tune prompts",
                us: "Paste your link. About a minute.",
              },
              {
                dim: "Pricing",
                them: "Tiers plus message credits to count",
                us: "One flat price",
              },
              {
                dim: "Built for",
                them: "Any business, every channel",
                us: "Your shop, your counter",
              },
            ].map((row) => (
              <div className="versus-row" key={row.dim}>
                <span className="versus-dim">{row.dim}</span>
                <span className="versus-them">
                  <span className="versus-struck">{row.them}</span>
                </span>
                <span className="versus-us">{row.us}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="home-pricing wrap">
          <div>
            <p className="small muted">One honest price</p>
            <h2 data-heading-reveal>
              A small addition.
              <br />A lighter day.
            </h2>
            <p>
              Answers from your website, a clerk on your site,
              <br />
              and visitor emails waiting at your counter.
            </p>
          </div>
          <div className="home-price">
            <p>
              <span className="odo" data-odo>
                <span className="sr-only">$24</span>
                <span className="odo-vis" aria-hidden="true">
                  $
                  {[2, 4].map((d, i) => (
                    <span className="odo-digit" key={i}>
                      <span className="odo-col" style={{ "--d": d } as React.CSSProperties}>
                        {DIGITS.map((n) => (
                          <span key={n}>{n}</span>
                        ))}
                      </span>
                    </span>
                  ))}
                </span>
              </span>{" "}
              / month
            </p>
            <p>
              One shop, up to 1,000 messages a month. No credits to count
              down, no surprise overage, no per-channel add-ons.
            </p>
            <Link className="text-link" href="/pricing">
              See what’s included
              <Arrow diagonal />
            </Link>
          </div>
        </section>
        <section className="closing-section is-dark" data-closing>
          <div className="closing-panel" aria-hidden="true" />
          <div className="closing-inner wrap">
            <h2 data-heading-reveal>
              You tend the shop.
              <br />
              We’ll mind the questions.
            </h2>
            <a href="#shop-url" className="btn">
              Create my clerk
              <Arrow />
            </a>
            <p>No card needed to make a draft.</p>
          </div>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </>
  );
}
