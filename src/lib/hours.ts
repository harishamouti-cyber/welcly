import type { Shop } from "./types";

const TLD_ZONES: Record<string, string> = {
  uk: "Europe/London",
  ie: "Europe/Dublin",
  fr: "Europe/Paris",
  de: "Europe/Berlin",
  nl: "Europe/Amsterdam",
  es: "Europe/Madrid",
  it: "Europe/Rome",
  au: "Australia/Sydney",
  nz: "Pacific/Auckland",
  in: "Asia/Kolkata",
  pk: "Asia/Karachi",
  ae: "Asia/Dubai",
  ca: "America/Toronto",
};

/** The shop's time zone: the one the owner set, else a guess from the site's country ending. */
export function shopZone(shop: Pick<Shop, "hours_tz"> & { site_url?: string }) {
  if (shop.hours_tz) return shop.hours_tz;
  let host = "";
  try {
    host = new URL(shop.site_url || "").hostname;
  } catch {}
  return TLD_ZONES[host.split(".").pop() || ""] || "America/Toronto";
}

function part(now: Date, timeZone: string, type: Intl.DateTimeFormatPartTypes) {
  return (
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .find((item) => item.type === type)?.value || ""
  );
}

/** True when the shop published hours and the clock is outside them (Mon–Fri). */
export function shopIsClosed(
  shop: Pick<Shop, "hours_open" | "hours_close" | "hours_tz"> & { site_url?: string },
  now = new Date(),
) {
  const open = shop.hours_open;
  const close = shop.hours_close;
  if (!open || !close || !/^\d{2}:\d{2}$/.test(open) || !/^\d{2}:\d{2}$/.test(close))
    return false;
  const zone = shopZone(shop);
  const weekday = part(now, zone, "weekday");
  if (["Sat", "Sun"].includes(weekday)) return true;
  const clock = `${part(now, zone, "hour")}:${part(now, zone, "minute")}`;
  if (open <= close) return clock < open || clock >= close;
  return clock < open && clock >= close;
}
