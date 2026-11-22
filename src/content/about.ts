/**
 * The About page's people and contact details. Write these yourself, in your own words:
 * Google for Startups (and most investors) check that a real founder stands behind the site,
 * and screen out pages that read as AI-written.
 *
 * Until `name` is filled in, the founder section is hidden on the live site (in development
 * a reminder shows in its place). Until `email` is filled in, the contact section is hidden.
 */
export const FOUNDER = {
  /** Your full name, as on LinkedIn. */
  name: "",
  /** e.g. "Founder" */
  role: "Founder",
  /** e.g. "Lahore, Pakistan" */
  location: "",
  /** A real photo: put it at public/about/founder.jpg (square, at least 600×600) and write "/about/founder.jpg". */
  photo: "",
  /**
   * Two or three short paragraphs: who you are, what you did before, and why you are building
   * Welcly (what you saw small businesses go through). Plain words, first person.
   */
  story: [] as string[],
  /** Public profile links, shown under your name. Leave empty to hide. */
  links: { linkedin: "", x: "", github: "" },
};

export const COMPANY = {
  /** The month and year Welcly started, e.g. "November 2026". */
  founded: "",
  /** A real inbox on your own domain, e.g. hello@welcly.com. */
  email: "",
};
