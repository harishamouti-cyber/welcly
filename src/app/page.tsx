import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CreateClerk } from "@/components/create-clerk";
import { PagesStory } from "@/components/pages-story";
import { BellHero } from "@/components/bell-hero";
import { QuestionMarquee } from "@/components/question-marquee";
import { Statements } from "@/components/statements";
import { OfferReel } from "@/components/offer-reel";
import { PlaceSwitch } from "@/components/place-switch";
import { MarketingMotion } from "@/components/marketing-motion";
import { HeroSheets } from "@/components/hero-sheets";
import { Arrow, Mark } from "@/components/brand";
export const metadata: Metadata = { alternates: { canonical: "/" } };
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
            <HeroSheets />
          </div>
        </section>
        <BellHero />
        <PagesStory />
        <section className="stance wrap" data-reveal aria-labelledby="stance-heading">
          <p className="small muted">Not another AI chatbot</p>
          <h2 id="stance-heading" data-heading-reveal>
            Not a chatbot builder.
            <br />
            A clerk for your shop.
          </h2>
          <div className="stance-points">
            <div>
              <h3>From your pages, not the web.</h3>
              <p>
                It answers from the words you already wrote — not a model
                guessing to fill the silence.
              </p>
            </div>
            <div>
              <h3>One shop, one clerk.</h3>
              <p>
                Paste a link and it’s ready. No flows to build, no models to
                pick, no credits to count down.
              </p>
            </div>
            <div>
              <h3>It knows its limits.</h3>
              <p>
                No invented stock, no fake tracking. When it can’t answer, it
                takes an email and hands it to you.
              </p>
            </div>
          </div>
        </section>
        <section className="day wrap" aria-labelledby="day-heading">
          <div className="day-intro" data-reveal>
            <p className="small muted">A day at the counter</p>
            <h2 id="day-heading" data-heading-reveal>
              It gets better
              <br />
              every time you answer.
            </h2>
          </div>
          <div className="day-line" aria-hidden="true">
            <span data-draw />
          </div>
          <ol className="day-track" data-stagger>
            <li>
              <time>09:12</time>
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
              <time>13:40</time>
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
              <time>18:05</time>
              <p className="day-what">You add the answer in a line.</p>
              <div className="day-card day-note">
                <p className="day-label">Add an answer</p>
                <p className="day-typed">We engrave mugs for £6 each.</p>
              </div>
            </li>
            <li>
              <time>09:03</time>
              <p className="day-what">Next morning, it knows.</p>
              <div className="day-card">
                <p className="day-q">Can you engrave a mug?</p>
                <p className="day-a">
                  We engrave mugs for £6 each.
                  <span>Owner notes</span>
                </p>
              </div>
            </li>
          </ol>
        </section>
        <QuestionMarquee />
        <OfferReel />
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
        <section className="limits wrap" aria-labelledby="limits-heading">
          <h2 id="limits-heading" data-heading-reveal>
            A clerk that will
            <br />
            not pretend.
          </h2>
          <ul>
            <li>
              <h3>No invented hours or prices.</h3>
              <p>It quotes your page, word for word, or it says nothing.</p>
            </li>
            <li>
              <h3>No live stock.</h3>
              <p>
                The clerk knows the pages it read, not the shelf in this minute.
              </p>
            </li>
            <li>
              <h3>No order lookup.</h3>
              <p>It cannot see a parcel. It can take an email so you can.</p>
            </li>
            <li>
              <h3>No payment.</h3>
              <p>
                Visitors still buy on your site. Welcly does not take a card.
              </p>
            </li>
            <li>
              <h3>No confirmed booking.</h3>
              <p>A visit request is a note. The time is yours to accept.</p>
            </li>
            <li>
              <h3>No second product.</h3>
              <p>One shop, one clerk, one link, one line of code.</p>
            </li>
          </ul>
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
                <span className="c-tag">&lt;script</span>{" "}
                <span className="c-attr">src</span>=
                <span className="c-str">&quot;https://welcly.com/embed.js&quot;</span>
                {"\n        "}
                <span className="c-attr">data-shop</span>=
                <span className="c-str">&quot;your-shop&quot;</span>
                <span className="c-tag">&gt;&lt;/script&gt;</span>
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
                <div className="oneline-launcher">
                  <Mark inverse />
                  Ask the shop
                </div>
              </div>
            </div>
          </div>
        </section>
        <Statements />
        <section className="versus wrap" data-reveal aria-labelledby="versus-heading">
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
                <span className="versus-them">{row.them}</span>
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
              <span>$24</span> / month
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
        <section className="closing-section wrap">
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
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </>
  );
}
