import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CreateClerk } from "@/components/create-clerk";
import { LiveDemo } from "@/components/live-demo";
import { OfferReel } from "@/components/offer-reel";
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
        <LiveDemo />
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
          <ol>
            <li>
              <h3>A store.</h3>
              <p>
                Shipping, returns, and the questions under a product. Welcly
                reads the pages. It does not need to be installed as a Shopify
                app.
              </p>
            </li>
            <li>
              <h3>A salon or a studio.</h3>
              <p>
                Hours, prices you have published, and how to book a visit. The
                clerk can take a preferred time. You confirm it.
              </p>
            </li>
            <li>
              <h3>A clinic.</h3>
              <p>
                Only what the public site says. If a policy is missing, the
                clerk stops and asks for an email.
              </p>
            </li>
            <li>
              <h3>The shop on the corner.</h3>
              <p>
                A homepage, a visit page, a phone number in the footer. That is
                enough to open a counter.
              </p>
            </li>
          </ol>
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
        <section className="home-pricing wrap">
          <div>
            <p className="small muted">One shop. One simple plan.</p>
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
              One shop, up to 1,000 messages a month.
              <br />
              Try a draft before committing to anything.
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
