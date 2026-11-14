import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CreateClerk } from "@/components/create-clerk";
import { ScrollStory } from "@/components/scroll-story";
import { WebglHero } from "@/components/webgl-hero";
import { QuestionMarquee } from "@/components/question-marquee";
import { Statements } from "@/components/statements";
import { OfferReel } from "@/components/offer-reel";
import { PlaceSwitch } from "@/components/place-switch";
import { MarketingMotion } from "@/components/marketing-motion";
import { Arrow, Mark } from "@/components/brand";
export const metadata: Metadata = { alternates: { canonical: "/" } };
export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <section className="hero wrap">
          <div className="hero-heading-row">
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
                Paste your website. Welcly reads those pages and becomes a clerk
                that can greet visitors, answer from your own words, and take an
                email when it should not guess.
              </p>
            </div>
          </div>
          <div className="hero-shelf" aria-hidden="true">
            <span />
          </div>
          <div className="hero-form-row" data-hero-form>
            <CreateClerk />
            <p className="hero-reassurance">
              <span aria-hidden="true">↳</span>Your website already knows the
              answers.
              <br />
              Give it someone to welcome the questions.
            </p>
          </div>
        </section>
        <WebglHero />
        <section className="stance wrap" data-reveal aria-labelledby="stance-heading">
          <p className="small muted">Not another AI chatbot</p>
          <h2 id="stance-heading">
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
        <ScrollStory />
        <section className="vow wrap" data-reveal>
          <p className="small muted">The promise</p>
          <h2>
            If it isn’t on your page,
            <br />
            it isn’t in the answer.
          </h2>
          <p>
            Most bots fill the gaps by inventing. Welcly stops, says it doesn’t
            know, and passes the question to you. That restraint is the whole
            product.
          </p>
        </section>
        <QuestionMarquee />
        <OfferReel />
        <section className="places wrap" aria-labelledby="places-heading">
          <div>
            <p className="small muted">Any shop with a public website.</p>
            <h2 id="places-heading">
              It already knows
              <br />
              who it is for.
            </h2>
          </div>
          <PlaceSwitch />
        </section>
        <section className="limits wrap" aria-labelledby="limits-heading">
          <h2 id="limits-heading">
            A clerk that will
            <br />
            not pretend.
          </h2>
          <ul>
            <li>
              <h3>No invented hours or prices.</h3>
              <p>
                If the sentence is not on your site, it is not in the answer.
              </p>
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
        <section className="how-section wrap" aria-labelledby="how-heading">
          <div className="section-intro">
            <p className="small muted">From your website to your welcome.</p>
            <h2 id="how-heading">
              A helping hand.
              <br />
              Without the homework.
            </h2>
            <Link className="text-link" href="/how">
              A closer look
              <Arrow diagonal />
            </Link>
          </div>
          <ol className="steps-list">
            <li>
              <span className="step-index">01</span>
              <div>
                <h3>Paste your site.</h3>
                <p>
                  Your hours, your shipping, your story. Welcly reads the public
                  pages you already wrote.
                </p>
              </div>
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="m9 15 6-6M8 9 6 11a4 4 0 0 0 6 6l2-2m2-6 2-2a4 4 0 0 0-6-6l-2 2"
                  stroke="currentColor"
                  strokeWidth="1.3"
                />
              </svg>
            </li>
            <li>
              <span className="step-index">02</span>
              <div>
                <h3>Say hello to your clerk.</h3>
                <p>
                  Ask the questions your visitors ask. Every answer comes with
                  the page it came from.
                </p>
              </div>
              <Mark />
            </li>
            <li>
              <span className="step-index">03</span>
              <div>
                <h3>Open your counter.</h3>
                <p>
                  Paste one line onto your site, or share a link. Your next
                  visitor has someone to ask.
                </p>
              </div>
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16"
                  stroke="currentColor"
                  strokeWidth="1.3"
                />
              </svg>
            </li>
          </ol>
        </section>
        <section className="promise-section wrap">
          <div className="promise-icon">
            <Mark />
          </div>
          <h2>
            A good clerk knows
            <br />
            when to ask the owner.
          </h2>
          <div className="promise-copy">
            <p>
              Some answers need a person. If it isn’t on your website, Welcly
              won’t make it up.
            </p>
            <p>
              Instead, it takes an email. You pick up the conversation when
              you’re ready.
            </p>
            <Link className="text-link" href="/example">
              Ask it something it doesn’t know
              <Arrow diagonal />
            </Link>
          </div>
        </section>
        <Statements />
        <section className="versus wrap" data-reveal aria-labelledby="versus-heading">
          <div className="versus-intro">
            <p className="small muted">The difference</p>
            <h2 id="versus-heading">A clerk, not a chatbot.</h2>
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
            <h2>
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
          <h2>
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
