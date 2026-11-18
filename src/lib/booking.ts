import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { adminDb } from "./supabase";
import { hasDatabase } from "./config";
import type { Booking, BookingService, BookingSlot, OpenSlot } from "./types";

type State = {
  services: BookingService[];
  slots: BookingSlot[];
  bookings: Booking[];
};

const file = path.join(process.cwd(), ".data", "welcly-booking.json");
let queue: Promise<unknown> = Promise.resolve();

function storageReady() {
  return (
    hasDatabase ||
    process.env.WELCLY_LOCAL_MODE === "true" ||
    process.env.NODE_ENV === "development"
  );
}

async function local<T>(fn: (s: State) => T | Promise<T>, write = false) {
  if (!storageReady()) {
    if (write)
      throw new Error(
        "The chatbot service is not configured yet. Please try again later.",
      );
    return fn({ services: [], slots: [], bookings: [] });
  }
  const job = queue.then(async () => {
    let state: State;
    try {
      state = JSON.parse(await readFile(file, "utf8"));
      state.services ||= [];
      state.slots ||= [];
      state.bookings ||= [];
    } catch {
      state = { services: [], slots: [], bookings: [] };
    }
    const result = await fn(state);
    if (write) {
      await mkdir(path.dirname(file), { recursive: true });
      const temp = `${file}.${randomUUID()}.tmp`;
      await writeFile(temp, JSON.stringify(state), { mode: 0o600 });
      await rename(temp, file);
    }
    return result;
  });
  queue = job.catch(() => undefined);
  return job;
}

function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export async function listServices(shopId: string): Promise<BookingService[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("booking_services")
      .select("*")
      .eq("shop_id", shopId)
      .order("created_at");
    check(error);
    return data || [];
  }
  return local((s) => s.services.filter((item) => item.shop_id === shopId));
}

export async function addService(input: {
  shopId: string;
  name: string;
  durationMin: number;
  price?: string | null;
}): Promise<BookingService> {
  const row: BookingService = {
    id: randomUUID(),
    shop_id: input.shopId,
    name: input.name,
    duration_min: input.durationMin,
    price: input.price || null,
    created_at: new Date().toISOString(),
  };
  if (hasDatabase) {
    const { error } = await adminDb().from("booking_services").insert(row);
    check(error);
    return row;
  }
  await local((s) => {
    s.services.push(row);
  }, true);
  return row;
}

export async function listSlots(shopId: string): Promise<BookingSlot[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("booking_slots")
      .select("*")
      .eq("shop_id", shopId)
      .order("starts_at");
    check(error);
    return data || [];
  }
  return local((s) =>
    s.slots
      .filter((item) => item.shop_id === shopId)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
  );
}

export async function addSlot(input: {
  shopId: string;
  serviceId: string;
  startsAt: string;
}): Promise<BookingSlot> {
  const services = await listServices(input.shopId);
  if (!services.some((service) => service.id === input.serviceId))
    throw new Error("That service is not on this chatbot.");
  const row: BookingSlot = {
    id: randomUUID(),
    shop_id: input.shopId,
    service_id: input.serviceId,
    starts_at: input.startsAt,
    created_at: new Date().toISOString(),
  };
  if (hasDatabase) {
    const { error } = await adminDb().from("booking_slots").insert(row);
    check(error);
    return row;
  }
  await local((s) => {
    s.slots.push(row);
  }, true);
  return row;
}

export async function listBookings(shopId: string): Promise<Booking[]> {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("bookings")
      .select("*")
      .eq("shop_id", shopId)
      .order("created_at", { ascending: false });
    check(error);
    return data || [];
  }
  return local((s) =>
    s.bookings
      .filter((item) => item.shop_id === shopId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
  );
}

async function takenSlotIds(shopId: string) {
  if (hasDatabase) {
    const { data, error } = await adminDb()
      .from("bookings")
      .select("slot_id")
      .eq("shop_id", shopId)
      .neq("status", "cancelled")
      .not("slot_id", "is", null);
    check(error);
    return new Set((data || []).map((row) => row.slot_id as string));
  }
  const bookings = await listBookings(shopId);
  return new Set(
    bookings
      .filter((item) => item.status !== "cancelled" && item.slot_id)
      .map((item) => item.slot_id as string),
  );
}

export async function listOpenSlots(shopId: string): Promise<OpenSlot[]> {
  const [services, slots, taken] = await Promise.all([
    listServices(shopId),
    listSlots(shopId),
    takenSlotIds(shopId),
  ]);
  const now = Date.now();
  return slots
    .filter(
      (slot) =>
        !taken.has(slot.id) && Date.parse(slot.starts_at) > now,
    )
    .map((slot) => {
      const service = services.find((item) => item.id === slot.service_id);
      if (!service) return null;
      return {
        id: slot.id,
        service_id: service.id,
        service_name: service.name,
        starts_at: slot.starts_at,
        duration_min: service.duration_min,
        price: service.price,
      };
    })
    .filter(Boolean) as OpenSlot[];
}

export async function createBooking(input: {
  shopId: string;
  slotId: string;
  email: string;
  phone?: string | null;
  name?: string | null;
  note?: string | null;
}): Promise<Booking> {
  const open = await listOpenSlots(input.shopId);
  const slot = open.find((item) => item.id === input.slotId);
  if (!slot) throw new Error("That time is no longer open.");
  const row: Booking = {
    id: randomUUID(),
    shop_id: input.shopId,
    service_id: slot.service_id,
    slot_id: slot.id,
    visitor_name: input.name || null,
    email: input.email,
    phone: input.phone || null,
    note: input.note || null,
    status: "requested",
    created_at: new Date().toISOString(),
  };
  if (hasDatabase) {
    const { error } = await adminDb().from("bookings").insert(row);
    check(error);
    return row;
  }
  await local((s) => {
    s.bookings.unshift(row);
  }, true);
  return row;
}
