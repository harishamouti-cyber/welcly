import { shopZone } from "@/lib/hours";
import type { Metadata } from "next";
import { ownedShop } from "@/lib/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { BookingPanel } from "@/components/booking-panel";
import { listBookings, listOpenSlots, listServices } from "@/lib/booking";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Bookings",
  robots: { index: false, follow: false },
};

export default async function BookingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await ownedShop(slug);
  const [services, open, bookings] = await Promise.all([
    listServices(shop.id),
    listOpenSlots(shop.id),
    listBookings(shop.id),
  ]);
  return (
    <DashboardShell shop={shop} active="/booking">
      <div className="dashboard-heading">
        <h1>Bookings</h1>
        <p>
          Add services and open times. Visitors pick a slot in Mae’s chat. You
          get the request here and by email.
        </p>
      </div>
      <BookingPanel
        slug={slug}
        services={services}
        open={open}
        bookings={bookings}
        bookingLink={shop.booking_link || ""}
        hoursOpen={shop.hours_open || ""}
        hoursClose={shop.hours_close || ""}
        hoursTz={shop.hours_tz || ""}
        guessedTz={shopZone(shop)}
      />
    </DashboardShell>
  );
}
