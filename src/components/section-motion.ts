import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(SplitText, ScrollTrigger);

// Motion for the sections after the chapters (WELCLY-CHAPTERS-SPEC.md §8).
// Runs only inside MarketingMotion's reduced-motion-safe context; the
// markup is already the final state, so nothing here is needed to read it.
// `wide` (≥ 901px) gets scroll-scrubbed beats; phones get one-time reveals.
export function sectionMotion({ wide }: { wide: boolean }) {
  const splits: SplitText[] = [];
  const cleanups: (() => void)[] = [];

  // A day at the counter: the rule draws and each stop lands as it is reached.
  const day = document.querySelector<HTMLElement>("[data-day]");
  if (day) {
    const rule = day.querySelector(".day-line span");
    const stops = gsap.utils.toArray<HTMLElement>(".day-track > li", day);
    const typed = day.querySelector<HTMLElement>(".day-typed");
    const hl = day.querySelector(".day-hl");
    const finish = gsap.timeline({ paused: true });
    if (typed) {
      const sp = SplitText.create(typed, { type: "chars", aria: "auto" });
      splits.push(sp);
      gsap.set(sp.chars, { opacity: 0 });
      finish.to(sp.chars, { opacity: 1, duration: 0.01, stagger: 0.02 });
    }
    if (hl) {
      gsap.set(hl, { scaleX: 0 });
      finish.to(hl, { scaleX: 1, duration: 0.6, ease: "power4.inOut" }, "+=0.2");
    }
    const parts = (li: HTMLElement) => ({
      time: li.querySelector("time span"),
      what: li.querySelector(".day-what"),
      card: li.querySelector(".day-card"),
    });
    if (wide) {
      stops.forEach((li) => {
        const { time, what, card } = parts(li);
        gsap.set(time, { yPercent: 100 });
        gsap.set(what, { opacity: 0 });
        gsap.set(card, { y: 40, rotate: -2, opacity: 0 });
      });
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: day.querySelector(".day-line"),
          start: "top 85%",
          end: "top 30%",
          scrub: 1,
        },
      });
      tl.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 4 }, 0);
      stops.forEach((li, i) => {
        const { time, what, card } = parts(li);
        tl.to(time, { yPercent: 0, duration: 0.6 }, i)
          .to(what, { opacity: 1, duration: 0.6 }, i + 0.1)
          .to(card, { y: 0, rotate: 0, opacity: 1, duration: 0.8 }, i + 0.15);
      });
      tl.call(() => void finish.play(), undefined, 2.95);
    } else {
      gsap.from(stops, {
        opacity: 0,
        y: 28,
        duration: 0.9,
        ease: "expo.out",
        stagger: 0.14,
        scrollTrigger: { trigger: day.querySelector(".day-track"), start: "top 80%", once: true },
        onComplete: () => void finish.play(),
      });
    }
  }

  // One line install: the snippet "pastes" in, then the launcher appears.
  const demo = document.querySelector<HTMLElement>(".oneline-demo");
  if (demo) {
    const chars = demo.querySelectorAll(".oc");
    const launcher = demo.querySelector(".oneline-launcher");
    const bubble = demo.querySelector(".oneline-bubble");
    gsap.set(chars, { opacity: 0 });
    gsap.set(launcher, { scale: 0.9, opacity: 0 });
    gsap.set(bubble, { y: 8, opacity: 0 });
    gsap
      .timeline({ scrollTrigger: { trigger: demo, start: "top 75%", once: true } })
      .to(chars, { opacity: 1, duration: 0.01, stagger: 0.012 })
      .to(launcher, { scale: 1, opacity: 1, duration: 0.6, ease: "expo.out" }, "+=0.15")
      .to(bubble, { y: 0, opacity: 1, duration: 0.5, ease: "expo.out" }, "+=0.1");
  }

  // Clerk vs chatbot: rows arrive one by one; the generic answers get struck.
  const versus = document.querySelector<HTMLElement>("[data-versus]");
  if (versus) {
    const rows = gsap.utils.toArray<HTMLElement>(".versus-row", versus);
    const grid = versus.querySelector(".versus-grid");
    if (wide) {
      gsap.set(rows, { y: 24, opacity: 0 });
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: grid, start: "top 85%", end: "top 40%", scrub: 1 },
      });
      rows.forEach((row, i) => tl.to(row, { y: 0, opacity: 1, duration: 1 }, i * 0.8));
    } else {
      gsap.from(rows, {
        y: 24,
        opacity: 0,
        duration: 0.9,
        ease: "expo.out",
        stagger: 0.1,
        scrollTrigger: { trigger: grid, start: "top 80%", once: true },
      });
    }
    rows.forEach((row) => {
      const struck = row.querySelector<HTMLElement>(".versus-struck");
      if (!struck) return;
      // One strike per rendered line, so wrapped answers are struck cleanly.
      const sp = SplitText.create(struck, { type: "lines", linesClass: "vs-line", aria: "auto" });
      splits.push(sp);
      gsap.set(sp.lines, { "--s": 0 });
      gsap.to(sp.lines, {
        "--s": 1,
        duration: 0.5,
        ease: "power4.inOut",
        stagger: 0.1,
        scrollTrigger: { trigger: row, start: "top 78%", once: true },
      });
    });
  }

  // Pricing: the digits roll into place like an odometer.
  gsap.utils.toArray<HTMLElement>("[data-odo] .odo-col").forEach((col, i) => {
    const d = Number(col.style.getPropertyValue("--d"));
    gsap.fromTo(
      col,
      { y: 0, yPercent: -10 * ((d + 3 + i * 4) % 10) },
      {
        yPercent: -10 * d,
        duration: 1.2,
        delay: i * 0.08,
        ease: "expo.out",
        scrollTrigger: { trigger: col, start: "top 85%", once: true },
      },
    );
  });

  // Closing: a black panel rises behind the last section.
  const closing = document.querySelector<HTMLElement>("[data-closing]");
  if (closing) {
    const panel = closing.querySelector(".closing-panel");
    const dark = (t: number) => closing.classList.toggle("is-dark", t > 0.35);
    closing.classList.remove("is-dark");
    if (wide) {
      gsap.fromTo(
        panel,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: "none",
          scrollTrigger: {
            trigger: closing,
            start: "top 100%",
            end: "top 40%",
            scrub: 1,
            onUpdate: (self) => dark(self.progress),
          },
        },
      );
    } else {
      gsap.fromTo(
        panel,
        { scaleY: 0 },
        {
          scaleY: 1,
          duration: 0.9,
          ease: "expo.out",
          scrollTrigger: { trigger: closing, start: "top 75%", once: true },
          onUpdate() {
            dark(this.progress());
          },
        },
      );
    }
    cleanups.push(() => closing.classList.add("is-dark"));
  }

  return () => {
    splits.forEach((sp) => sp.revert());
    cleanups.forEach((fn) => fn());
  };
}
