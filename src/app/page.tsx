import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CreateMae } from "@/components/create-mae";
import { MarketingMotion } from "@/components/marketing-motion";
import { Arrow } from "@/components/brand";
import { TypingHeadline } from "@/components/home/typing-headline";
import { MaeCarousel } from "@/components/home/mae-carousel";
import { MaeReadStory } from "@/components/home/mae-read-story";
import { ExpandingShops } from "@/components/home/expanding-shops";
import { HorizontalSteps } from "@/components/home/horizontal-steps";
import { BeforeAfter } from "@/components/home/before-after";
import { StatsCountup } from "@/components/home/stats-countup";
import { ShopMarquee } from "@/components/home/shop-marquee";
import { DeviceMockups } from "@/components/home/device-mockups";
import { ThemeSwap } from "@/components/home/theme-swap";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const FAQ = [
  {
    q: "Do I need to write answers myself?",
    a: "No. Paste your website. Welcly reads the public pages you already published and Mae answers from those words.",
  },
  {
    q: "Will Mae invent prices or shipping rules?",
    a: "No. If a fact is not on your site, Mae says she does not know and can take an email instead.",
  },
  {
    q: "Can I try before paying?",
    a: "Yes. Create a chatbot with no card. Claim it with your email when you want to keep it.",
  },
  {
    q: "Where does Mae appear?",
    a: "On your site with one script tag, or as a public link you can share anywhere.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="home-awwwards">
        <section className="hero hero-split wrap">
          <div className="hero-left">
            <span className="hero-note">
              <span className="status-dot" />
              Create your shop’s AI chatbot — Mae answers
            </span>
            <TypingHeadline />
            <p className="hero-lead">
              Paste any public URL. Welcly builds an AI chatbot for that shop.
              Mae answers visitors from your own words — products, policies,
              hours — and asks for an email or phone when she should not guess.
            </p>
            <CreateMae />
          </div>
          <MaeCarousel />
        </section>

        <ShopMarquee />
        <MaeReadStory />
        <ExpandingShops />
        <HorizontalSteps />
        <BeforeAfter />
        <StatsCountup />
        <DeviceMockups />

        <section
          className="limits wrap"
          aria-labelledby="limits-heading"
          data-reveal
        >
          <h2 id="limits-heading">
            Mae will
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
                Mae knows the pages she read, not the shelf in this minute.
              </p>
            </li>
            <li>
              <h3>No order lookup.</h3>
              <p>
                She cannot see a parcel. She can take an email so you can.
              </p>
            </li>
          </ul>
        </section>

        <section className="home-pricing wrap" id="pricing" data-reveal>
          <div>
            <p className="small muted">Simple pricing</p>
            <h2>$24 / month</h2>
            <p>
              One shop. Up to 1,000 messages. Hide “Powered by Welcly” on paid.
            </p>
          </div>
          <Link className="btn" href="/pricing">
            See the plan
            <Arrow />
          </Link>
        </section>

        <section
          className="home-faq wrap"
          aria-labelledby="faq-heading"
          data-reveal
        >
          <h2 id="faq-heading">Questions, answered.</h2>
          <div className="faq-list">
            {FAQ.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <ThemeSwap />

        <section className="giant-wordmark" aria-hidden="true">
          <p>Welcly</p>
        </section>
      </main>
      <SiteFooter />
      <MarketingMotion />
    </>
  );
}
