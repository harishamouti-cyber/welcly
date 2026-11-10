"use client";

const CHAPTERS = [
  {
    n: "01",
    title: "She reads what you wrote",
    copy: "Mae never invents a price, a policy, or a promise. If it is not on your site, she says so.",
  },
  {
    n: "02",
    title: "She greets at the counter",
    copy: "One open mark. One calm voice. A visitor asks — Mae answers from your pages.",
  },
  {
    n: "03",
    title: "She hands off when needed",
    copy: "Talk to a person. An email lands with you. The conversation is marked needs-reply.",
  },
];

export function ScrollStory() {
  return (
    <section className="scroll-story" aria-label="How Mae works">
      {CHAPTERS.map((c) => (
        <article key={c.n} className="scroll-chapter" data-reveal>
          <div className="wrap scroll-chapter-inner">
            <span className="scroll-chapter-n">{c.n}</span>
            <h2>{c.title}</h2>
            <p>{c.copy}</p>
          </div>
        </article>
      ))}
    </section>
  );
}
