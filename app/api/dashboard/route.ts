import { fail, requestsNeedingReview, rows, staff } from "../../lib/server";

const bookingFields = "id,booking_id,customer_id,start_time,end_time,status";
const callbackFields = "id,customer_id,booking_id,reason,status,created_at";

export async function GET() {
  try {
    const started = performance.now();
    const user = await staff();
    const authenticated = performance.now();
    // Read the existing foreign-key relations together, selecting display fields only.
    const [customerGraph, automationRequests] = await Promise.all([
      rows("customers", { select: `id,name,phone,zip_code,bookings(${bookingFields}),callbacks(${callbackFields})` }),
      requestsNeedingReview(),
    ]);
    const customers: Record<string, unknown>[] = [];
    const rawBookings: Record<string, unknown>[] = [];
    const rawCallbacks: Record<string, unknown>[] = [];
    await Promise.all(customerGraph.map(async row => {
      const { bookings: nestedBookings, callbacks: nestedCallbacks, ...customer } = row;
      customers.push(customer);
      const bookings = Array.isArray(nestedBookings) ? nestedBookings as Record<string, unknown>[] : [];
      const callbacks = Array.isArray(nestedCallbacks) ? nestedCallbacks as Record<string, unknown>[] : [];
      // Embedded histories are capped at the API row limit; retain full pagination
      // for large individual histories instead of silently hiding older records.
      const [allBookings, allCallbacks] = await Promise.all([
        bookings.length >= 1000 ? rows("bookings", { select: bookingFields, filters: { customer_id: `eq.${customer.id}` } }) : Promise.resolve(bookings),
        callbacks.length >= 1000 ? rows("callbacks", { select: callbackFields, filters: { customer_id: `eq.${customer.id}` } }) : Promise.resolve(callbacks),
      ]);
      rawBookings.push(...allBookings);
      rawCallbacks.push(...allCallbacks);
    }));
    customers.sort((a,b) => String(a.id).localeCompare(String(b.id)));
    rawBookings.sort((a,b) => Number(a.id) - Number(b.id));
    rawCallbacks.sort((a,b) => String(a.created_at).localeCompare(String(b.created_at)) || String(a.id).localeCompare(String(b.id)));
    const byId = new Map(customers.map(c => [String(c.id), c]));
    const bookings = rawBookings.map(b => { const c = byId.get(String(b.customer_id)) || {}; return { ...b, booking_id: b.booking_id || `RF_${String(b.id).padStart(2, "0")}`, customer_name: c.name || "Unknown customer", customer_phone: c.phone || "", zip_code: c.zip_code || "" }; });
    const bookingReferenceById = new Map(rawBookings.map(b => [String(b.id), String(b.booking_id || `RF_${String(b.id).padStart(2, "0")}`)]));
    const callbacks = rawCallbacks.map(c => { const customer = byId.get(String(c.customer_id)) || {}; return { ...c, customer_name: customer.name || "Unknown customer", customer_phone: customer.phone || "", booking_id: c.booking_id ? bookingReferenceById.get(String(c.booking_id)) || null : null, booking_link_unresolved: Boolean(c.booking_id) && !bookingReferenceById.has(String(c.booking_id)) }; });
    return Response.json({ email: user.email, customers, bookings, callbacks, needsReview: automationRequests.length > 0, automationRequests }, { headers: {
      "Cache-Control": "private, no-store",
      "Server-Timing": `auth;dur=${(authenticated-started).toFixed(1)}, data;dur=${(performance.now()-authenticated).toFixed(1)}`,
    } });
  } catch (e) { return fail(e); }
}
