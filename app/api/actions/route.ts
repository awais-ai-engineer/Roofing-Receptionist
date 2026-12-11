import { deleteCancelledBooking, rows, ApiError, chicagoDay, chicagoHour, claimAutomationRequest, fail, finishAutomationRequest, getAutomationRequest, findRow, staff, update, validateDate, workflow } from "../../lib/server";

const name = (v: unknown) => typeof v === "string" ? v.trim() : "";
const phone = (v: unknown) => { const digits = String(v || "").replace(/\D/g, ""); return digits.length === 10 ? `+1${digits}` : digits.length === 11 && digits.startsWith("1") ? `+${digits}` : ""; };
const bookingNumber = (v: unknown) => { const match = /^RF_(\d+)$/.exec(String(v || "")); if (!match) throw new ApiError("Choose a valid booking.", 400); return Number(match[1]); };
const requestId = (v: unknown) => { if (typeof v !== "string" || !v.trim() || v.length > 120) throw new ApiError("A request ID is required to safely retry this action.", 400); return v.trim(); };
function checkResult(result: Record<string, unknown>, expected: string[]) {
  if (result.record_status === "save_failed") throw new ApiError("The Calendar change succeeded, but the booking record could not be saved. Check n8n and Supabase before retrying with the same request ID.", 502);
  if (!expected.includes(String(result.status))) throw new ApiError(String(result.message || `The scheduling workflow returned ${result.status || "an unknown result"}.`), 409);
  return result;
}

export async function POST(request: Request) {
  try {
    await staff();
    const body = await request.json() as Record<string, unknown>;
    const action = String(body.action || "");
    if (action === "availability") {
      if (body.zip_code !== "75001") throw new ApiError("Roof inspections are available only in ZIP 75001.", 400);
      validateDate(String(body.preferred_date || ""));
      return Response.json(await workflow("roofing/check-availability", { zip_code: "75001", preferred_date: body.preferred_date }));
    }
    if (action === "booking") {
      const customer_name = name(body.customer_name), customer_phone = phone(body.customer_phone);
      if (!customer_name || !customer_phone || body.zip_code !== "75001") throw new ApiError("Enter a name, a valid US phone number, and ZIP 75001.", 400);
      validateDate(String(body.preferred_date || ""));
      if (!/^(10|11|12|13|14|15|16):00$/.test(String(body.start_time || ""))) throw new ApiError("Select an available one-hour slot.", 400);
      const result = checkResult(await workflow("roofing/book-inspection", { customer_name, customer_phone, zip_code: "75001", preferred_date: body.preferred_date, start_time: body.start_time, request_id: requestId(body.request_id), source: "staff" }), ["booked"]);
      return Response.json({ ...result, message: `Booking ${result.booking_id || ""} was confirmed.` });
    }
    if (action === "callback") {
      const customer_name = name(body.customer_name), customer_phone = phone(body.customer_phone), reason = name(body.reason);
      if (!customer_name || !customer_phone || !reason) throw new ApiError("Enter a name, valid US phone number, and callback reason.", 400);
      const result = checkResult(await workflow("roofing/request-callback", { customer_name, customer_phone, reason, request_id: requestId(body.request_id) }), ["callback_requested"]);
      return Response.json({ ...result, message: "Callback request was saved. It is not linked to a booking." });
    }
    if (["cancel", "reschedule", "complete"].includes(action)) {
      const id = bookingNumber(body.booking_id);
      const booking = await findRow("bookings", id, "id,booking_id,customer_id,start_time,end_time,status");
      if (!booking) throw new ApiError("Booking not found.", 404);
      if (action === "complete") {
        if (booking.status === "completed") return Response.json({ status: "completed", replayed: true, message: "This inspection was already completed. Its Calendar event was kept." });
        if (!["confirmed", "rescheduled"].includes(String(booking.status))) throw new ApiError("This booking can no longer be changed.", 409);
        await update("bookings", id, { status: "completed" });
        return Response.json({ status: "completed", message: "Inspection marked completed. Its Calendar event was kept." });
      }
      if (body.confirmed !== true) throw new ApiError("Confirm this change with the customer first.", 400);
      const key = requestId(body.request_id);
      const intent = { booking_id: body.booking_id, preferred_date: action === "reschedule" ? body.preferred_date : null, start_time: action === "reschedule" ? body.start_time : null };
      const prior = await getAutomationRequest(key);
      if (prior) {
        const savedIntent = (prior.payload || {}) as Record<string, unknown>;
        if (prior.action !== action || Object.keys(intent).some(field => savedIntent[field] !== intent[field as keyof typeof intent])) throw new ApiError("This request ID belongs to a different change. Use a new ID for a new action.", 409);
        if (prior.status === "completed") return Response.json({ ...(prior.result as Record<string, unknown>), replayed: true });
        const applied = action === "cancel" ? booking.status === "cancelled" : booking.status === "rescheduled" && chicagoDay(String(booking.start_time)) === body.preferred_date && chicagoHour(String(booking.start_time)) === body.start_time;
        if (applied) {
          const recovered = { status: action === "cancel" ? "cancelled" : "rescheduled", booking_id: body.booking_id, record_status: "saved", replayed: true, message: "The previous request already changed this booking." };
          await finishAutomationRequest(key, recovered);
          return Response.json(recovered);
        }
        throw new ApiError("The previous request has an uncertain outcome. No second Calendar action was sent. Check n8n and Calendar before retrying.", 409);
      }
      if (!["confirmed", "rescheduled"].includes(String(booking.status))) throw new ApiError("This booking can no longer be changed.", 409);
      if (new Date(String(booking.start_time)).getTime() <= Date.now()) throw new ApiError("A past or started appointment cannot be changed here.", 409);
      const customer = await findRow("customers", String(booking.customer_id), "id,name,phone");
      if (!customer) throw new ApiError("The customer record is missing.", 409);
      // The n8n RPC renders booking times in America/Chicago before its lookup.
      const payload: Record<string, unknown> = { action, customer_name: customer.name, customer_phone: customer.phone, current_date: chicagoDay(String(booking.start_time)), current_start_time: chicagoHour(String(booking.start_time)), confirmed: true, request_id: key };
      if (action === "cancel") payload.reason = name(body.reason);
      if (action === "reschedule") {
        validateDate(String(body.preferred_date || ""));
        if (!/^(10|11|12|13|14|15|16):00$/.test(String(body.start_time || ""))) throw new ApiError("Select an available replacement slot.", 400);
        payload.preferred_date = body.preferred_date; payload.start_time = body.start_time;
      }
      await claimAutomationRequest(key, action, intent);
      const result = checkResult(await workflow("roofing/manage-inspection", payload), [action === "cancel" ? "cancelled" : "rescheduled"]);
      await finishAutomationRequest(key, result);
      return Response.json(result);
    }
    if (action === "edit" || action === "delete") {
      if (body.confirmed !== true) throw new ApiError("Confirm this change first.",400);
      const id = bookingNumber(body.booking_id);
      const booking = await findRow("bookings",id,"id,customer_id,status");
      if (!booking) throw new ApiError("Booking not found.",404);
      if (action === "edit") {
        const customer_name = name(body.customer_name), customer_phone = phone(body.customer_phone);
        if (!customer_name || customer_name.length > 150 || !customer_phone) throw new ApiError("Enter a name and valid US phone number.",400);
        await update("customers",String(booking.customer_id),{name:customer_name,phone:customer_phone});
        return Response.json({status:"updated",message:"Customer contact details updated. Existing Calendar notes were kept."});
      }
      if (booking.status !== "cancelled") throw new ApiError("Cancel the booking before deleting it. Completed inspection history is retained.",409);
      const linked = await rows("callbacks",{select:"id",filters:{booking_id:`eq.${id}`}});
      if (linked.length) throw new ApiError("This booking has linked callbacks. Keep it to preserve their history.",409);
      await deleteCancelledBooking(id);
      return Response.json({status:"deleted",message:"Cancelled booking deleted. Customer details were kept."});
    }
    if (action === "callback-status") {
      if (!["pending", "contacted", "closed"].includes(String(body.status))) throw new ApiError("Choose a valid callback status.", 400);
      const id = String(body.callback_id || "");
      const callback = await findRow("callbacks", id, "id,status");
      if (!callback) throw new ApiError("Callback request not found.", 404);
      await update("callbacks", id, { status: body.status });
      return Response.json({ status: body.status, message: `Callback marked ${body.status}. This did not place a phone call.` });
    }
    throw new ApiError("Unknown action.", 400);
  } catch (e) { return fail(e); }
}
