import type { SetupStep } from "./setup";
import type { Shop } from "./types";

/** Welcome emails: day 0, 1, 3 and 7 after a chatbot is kept. Each one is about one next step. */
export const ONBOARDING_DAYS = [0, 1, 3, 7] as const;
export type OnboardingDay = (typeof ONBOARDING_DAYS)[number];

/**
 * The email due now, if any. An email is only sent inside its own two-day window, so an
 * account that was quiet for a week gets the day-7 note, not four emails at once.
 */
export function dueDay(createdAt: string, sent: string | undefined, now = Date.now()): OnboardingDay | null {
  const age = (now - Date.parse(createdAt)) / 86400000;
  const done = new Set((sent || "").split(",").filter(Boolean).map(Number));
  const due = [...ONBOARDING_DAYS].reverse().find((d) => age >= d && age < d + 2);
  return due !== undefined && !done.has(due) ? due : null;
}

export type OnboardingStats = { messages: number; leads: number; missed: number };

export function onboardingEmail(
  day: OnboardingDay,
  shop: Pick<Shop, "name" | "slug" | "bot_name" | "site_url">,
  steps: SetupStep[],
  stats: OnboardingStats,
  appUrl: string,
): { subject: string; text: string } | null {
  const bot = shop.bot_name || "Mae";
  const studio = `${appUrl}/dashboard/${shop.slug}`;
  const next = steps.find((s) => !s.done);
  const live = steps.find((s) => s.id === "install")?.done;
  const host = new URL(shop.site_url).hostname.replace(/^www\./, "");
  const sign = "\n\nWelcly\n(Four short setup emails in your first week, then only the Monday report. Reply “stop” to skip the rest.)";

  if (day === 0)
    return {
      subject: `${bot} is ready for ${shop.name}`,
      text: `${bot} has read your website and is ready to answer questions about ${shop.name}.\n\n${
        next ? `Your next step: ${next.title.toLowerCase()}. ${next.detail}\n${appUrl}${next.href}` : "Everything is set up."
      }\n\nYour Studio: ${studio}${sign}`,
    };
  if (day === 1) {
    if (live) return null;
    return {
      subject: `Put ${bot} on ${host} in two minutes`,
      text: `${bot} isn’t on ${host} yet. It takes one line of code, pasted before the closing </body> tag.\n\nThe install page has steps for Shopify, Wix, Squarespace and WordPress, and a button that emails the steps to whoever runs your site:\n${studio}/embed\n\nWhen it’s on, press “Check my site” and the step turns green.${sign}`,
    };
  }
  if (day === 3) {
    const tests = steps.find((s) => s.id === "test");
    if (tests && !tests.done)
      return {
        subject: `Check what ${bot} tells your customers`,
        text: `Answer tests let you save the questions customers ask most, and see that ${bot} answers them right. They run again by themselves every time your site is re-read.\n\n${tests.detail}\n${studio}/tests${sign}`,
      };
    return {
      subject: `Make ${bot} look like ${shop.name}`,
      text: `You can change ${bot}’s name, colour, first message and the questions it suggests, with a live preview:\n${studio}/settings${sign}`,
    };
  }
  // Day 7: the first week, in numbers.
  return {
    subject: `${bot}’s first week at ${shop.name}`,
    text: `In ${bot}’s first week: ${stats.messages} ${stats.messages === 1 ? "question" : "questions"} answered, ${stats.leads} ${
      stats.leads === 1 ? "visitor" : "visitors"
    } left an email, and ${stats.missed} ${stats.missed === 1 ? "question" : "questions"} weren’t on your site.${
      stats.missed ? `\n\nAdd the missing answers in Conversations, and ${bot} uses them right away:\n${studio}/conversations` : ""
    }${live ? "" : `\n\n${bot} isn’t on ${host} yet, so visitors can’t ask it. Install steps: ${studio}/embed`}\n\nFrom now on you’ll get a short report every Monday.${sign}`,
  };
}
