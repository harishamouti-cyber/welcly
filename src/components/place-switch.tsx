"use client";
import { useState } from "react";

const kinds = [
  {
    name: "A store",
    note: "Shipping and returns, from the pages already written. Not a Shopify app.",
    question: "Do you ship to Canada?",
    answer: "We ship across the United Kingdom and to Canada.",
    source: "Shipping & returns",
  },
  {
    name: "A salon",
    note: "Hours and a visit request. The shop confirms the time.",
    question: "What are your opening hours?",
    answer: "Open Tuesday to Saturday, 10am to 6pm.",
    source: "Visit the shop",
  },
  {
    name: "A clinic",
    note: "Only the public page. A missing policy becomes an email, not a guess.",
    question: "Do you take walk-ins?",
    answer:
      "I don’t know from our website. Leave your email and the shop can follow up.",
    source: "Not on the website",
  },
  {
    name: "A corner shop",
    note: "A homepage and a visit page are enough to open a counter.",
    question: "Are dogs welcome?",
    answer: "Dogs are welcome in the shop.",
    source: "Visit the shop",
  },
];

export function PlaceSwitch() {
  const [index, setIndex] = useState(0);
  const kind = kinds[index];
  return (
    <div className="place-switch">
      <div className="place-tabs" role="tablist" aria-label="Kinds of shop">
        {kinds.map((item, i) => (
          <button
            key={item.name}
            type="button"
            role="tab"
            aria-selected={i === index}
            onClick={() => setIndex(i)}
          >
            {item.name}
          </button>
        ))}
      </div>
      <div className="place-stage" role="tabpanel">
        <p>{kind.note}</p>
        <div className="place-exchange">
          <p className="place-q">{kind.question}</p>
          <p className="place-a">{kind.answer}</p>
          <p className="place-source">{kind.source}</p>
        </div>
      </div>
    </div>
  );
}
