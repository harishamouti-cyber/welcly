"use client";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { Booking, BookingService, OpenSlot } from "@/lib/types";

const noSubscribe = () => () => {};

export function BookingPanel({
  slug,
  services,
  open,
  bookings,
  bookingLink,
  hoursOpen,
  hoursClose,
  hoursTz,
  guessedTz,
}: {
  slug: string;
  services: BookingService[];
  open: OpenSlot[];
  bookings: Booking[];
  bookingLink: string;
  hoursOpen: string;
  hoursClose: string;
  hoursTz: string;
  /** Used when the owner hasn't set a zone: the browser's own, else one guessed from the site. */
  guessedTz: string;
}) {
  const router = useRouter();
  const browserTz = useSyncExternalStore(
    noSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    () => "",
  );
  const zone = hoursTz || browserTz || guessedTz;
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [when, setWhen] = useState("");

  async function send(body: Record<string, unknown>) {
    setError("");
    setStatus("");
    const response = await fetch(`/api/shops/${slug}/booking`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not save.");
    setStatus("Saved.");
    router.refresh();
  }

  return (
    <div className="booking-panels">
      <section>
        <h2>Services</h2>
        <form
          className="stack-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void send({
              kind: "service",
              name: form.get("name"),
              duration_min: form.get("duration_min"),
              price: form.get("price") || undefined,
            }).catch((err) =>
              setError(err instanceof Error ? err.message : "Could not save."),
            );
            e.currentTarget.reset();
          }}
        >
          <label className="booking-field">
            <span>Service</span>
            <input name="name" required maxLength={80} placeholder="e.g. Haircut" />
          </label>
          <label className="booking-field">
            <span>Minutes</span>
            <input name="duration_min" type="number" min={10} max={480} defaultValue={30} required />
          </label>
          <label className="booking-field">
            <span>Price (optional)</span>
            <input name="price" maxLength={40} placeholder="e.g. £25" />
          </label>
          <button className="btn secondary" type="submit">
            Add service
          </button>
        </form>
        <ul className="plain-list">
          {services.map((service) => (
            <li key={service.id}>
              {service.name}, {service.duration_min} min
              {service.price ? `, ${service.price}` : ""}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Open times</h2>
        <form
          className="stack-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const local = String(form.get("starts_at") || "");
            const starts = new Date(local);
            setWhen("");
            void send({
              kind: "slot",
              service_id: form.get("service_id"),
              starts_at: starts.toISOString(),
            }).catch((err) =>
              setError(err instanceof Error ? err.message : "Could not save."),
            );
          }}
        >
          <label className="booking-field">
            <span>Service</span>
          <select name="service_id" required defaultValue="">
            <option value="" disabled>
              Choose a service
            </option>
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
          </select>
          </label>
          <label className="booking-field">
            <span>Date and time</span>
            <input
              name="starts_at"
              type="datetime-local"
              required
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              aria-describedby="slot-when"
            />
            {/* The picker shows the browser's own order (often month first); this line removes doubt. */}
            <span id="slot-when" className="small muted" aria-live="polite">
              {when && !Number.isNaN(new Date(when).getTime())
                ? new Date(when).toLocaleString("en-GB", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Pick a day and time"}
            </span>
          </label>
          <button className="btn secondary" type="submit" disabled={!services.length}>
            Add time
          </button>
        </form>
        <ul className="plain-list">
          {open.map((slot) => (
            <li key={slot.id}>
              {slot.service_name} ·{" "}
              {new Date(slot.starts_at).toLocaleString("en-GB", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Calendar link and hours</h2>
        <p className="small muted">
          Optional Cal.com or Calendly link. Hours are used so Mae can ask for a
          phone or email when the shop is closed. Times use the time zone below.
        </p>
        <form
          className="stack-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void send({
              kind: "settings",
              booking_link: form.get("booking_link") || "",
              hours_open: form.get("hours_open") || "",
              hours_close: form.get("hours_close") || "",
              hours_tz: form.get("hours_tz") || zone,
            }).catch((err) =>
              setError(err instanceof Error ? err.message : "Could not save."),
            );
          }}
        >
          <label className="booking-field">
            <span>Calendar link (optional)</span>
            <input name="booking_link" type="url" defaultValue={bookingLink} placeholder="https://cal.com/your-shop" />
          </label>
          <label className="booking-field">
            <span>Opens</span>
            <input name="hours_open" defaultValue={hoursOpen} placeholder="09:00" pattern="\d{2}:\d{2}" />
          </label>
          <label className="booking-field">
            <span>Closes</span>
            <input name="hours_close" defaultValue={hoursClose} placeholder="18:00" pattern="\d{2}:\d{2}" />
          </label>
          <label className="booking-field">
            <span>Time zone</span>
            <input
              name="hours_tz"
              key={zone}
              defaultValue={zone}
              placeholder="Europe/London"
              list="booking-zones"
            />
            <datalist id="booking-zones">
              {[...new Set([zone, browserTz, guessedTz, "Europe/London", "America/New_York", "America/Los_Angeles", "Australia/Sydney"])]
                .filter(Boolean)
                .map((z) => (
                  <option key={z} value={z} />
                ))}
            </datalist>
          </label>
          <button className="btn secondary" type="submit">
            Save booking settings
          </button>
        </form>
      </section>

      <section>
        <h2>Requests</h2>
        {bookings.length ? (
          <ul className="plain-list">
            {bookings.map((booking) => (
              <li key={booking.id}>
                <strong>{booking.email}</strong>
                {booking.phone ? `, ${booking.phone}` : ""}
                {booking.visitor_name ? `, ${booking.visitor_name}` : ""}
                <span className="small muted">
                  {" "}
                  {new Date(booking.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="small muted">No booking requests yet.</p>
        )}
      </section>
      {status ? <p className="success">{status}</p> : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
