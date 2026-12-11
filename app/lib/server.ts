import { cookies } from "next/headers";



export const zone = "America/Chicago";

export const supabaseUrl = process.env.SUPABASE_URL || "https://btnqntsajdwkxmrsfixh.supabase.co";

const publishableKey = () => process.env.SUPABASE_PUBLISHABLE_KEY || "";

const secretKey = () => process.env.SUPABASE_SECRET_KEY || "";



export class ApiError extends Error { constructor(message: string, public status = 500) { super(message); } }

export const fail = (e: unknown) => Response.json({ message: e instanceof Error ? e.message : "Unexpected server error" }, { status: e instanceof ApiError ? e.status : 500 });

export function required(value: string, label: string) { if (!value) throw new ApiError(`${label} is not configured on the server.`, 503); return value; }



async function authFetch(path: string, token: string, init: RequestInit = {}) {

  return fetch(`${supabaseUrl}/auth/v1/${path}`, { ...init, headers: { apikey: required(publishableKey(), "SUPABASE_PUBLISHABLE_KEY"), ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json", ...init.headers }, cache: "no-store" });

}



export async function staff() {

  const jar = await cookies();

  let access = jar.get("rr_access")?.value || "";

  let response = access ? await authFetch("user", access) : null;

  if (!response?.ok) {

    const refresh = jar.get("rr_refresh")?.value;

    if (!refresh) throw new ApiError("Please sign in to continue.", 401);

    const renewed = await authFetch("token?grant_type=refresh_token", "", { method: "POST", body: JSON.stringify({ refresh_token: refresh }) });

    if (!renewed.ok) throw new ApiError("Your session expired. Please sign in again.", 401);

    const session = await renewed.json(); access = session.access_token;

    jar.set("rr_access", access, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: session.expires_in });

    jar.set("rr_refresh", session.refresh_token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });

    response = await authFetch("user", access);

  }

  if (!response.ok) throw new ApiError("Staff authorization failed.", 401);

  const user = await response.json();

  const allowed = (process.env.STAFF_ALLOWED_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

  if (!allowed.length) throw new ApiError("STAFF_ALLOWED_EMAILS is not configured on the server.", 503);

  if (!user.email || !allowed.includes(user.email.toLowerCase())) throw new ApiError("This account is not authorized for the staff dashboard.", 403);

  return user as { id: string; email: string };

}



type Table = "customers" | "bookings" | "callbacks" | "automation_requests";

type QueryOptions = { select?: string; filters?: Record<string, string> };



async function readQuery(table: Table, params: URLSearchParams) {

  const key = required(secretKey(), "SUPABASE_SECRET_KEY");

  const response = await fetch(`${supabaseUrl}/rest/v1/${table}?${params}`, { headers: { apikey: key }, cache: "no-store" });

  if (!response.ok) throw new ApiError(`Could not load ${table} from Supabase (${response.status}).`, 502);

  return await response.json() as Record<string, unknown>[];

}



export async function rows(table: Table, options: QueryOptions = {}) {

  const all: Record<string, unknown>[] = [];

  const order = table === "automation_requests" ? "request_id" : "id";

  for (let offset = 0; ; offset += 1000) {

    const params = new URLSearchParams({ select: options.select || "*", order: order + ".asc", limit: "1000", offset: String(offset), ...options.filters });

    const page = await readQuery(table, params);

    all.push(...page);

    if (page.length < 1000) return all;

  }

}



export async function findRow(table: Table, id: string | number, select = "*") {

  const records = await readQuery(table, new URLSearchParams({ select, id: "eq." + String(id), limit: "1" }));

  return records[0] || null;

}



export async function requestsNeedingReview() {

  const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();

  const records = await readQuery("automation_requests", new URLSearchParams({

    select: "status", limit: "1",

    or: `(status.in.(failed,needs_recovery,error,partial,pending),and(status.eq.processing,updated_at.lt.${cutoff}))`,

  }));

  return records;

}



export async function update(table: string, id: string | number, change: Record<string, unknown>) {

  const key = required(secretKey(), "SUPABASE_SECRET_KEY");

  const response = await fetch(`${supabaseUrl}/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, { method: "PATCH", headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(change), cache: "no-store" });

  if (!response.ok) throw new ApiError(`Supabase could not update ${table} (${response.status}): ${await response.text()}`, 502);

  const result = await response.json() as unknown[];

  if (result.length !== 1) throw new ApiError("The record was not found or was not updated.", 409);

  return result[0];

}



export async function getAutomationRequest(requestId: string) {

  const key = required(secretKey(), "SUPABASE_SECRET_KEY");

  const response = await fetch(`${supabaseUrl}/rest/v1/automation_requests?request_id=eq.${encodeURIComponent(requestId)}&select=*`, { headers: { apikey: key }, cache: "no-store" });

  if (!response.ok) throw new ApiError(`Could not check request history (${response.status}).`, 502);

  const records = await response.json() as Record<string, unknown>[];

  return records[0] || null;

}



export async function claimAutomationRequest(requestId: string, action: string, payload: Record<string, unknown>) {

  const key = required(secretKey(), "SUPABASE_SECRET_KEY");

  const response = await fetch(`${supabaseUrl}/rest/v1/automation_requests`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ request_id: requestId, action, status: "processing", payload, result: {} }), cache: "no-store" });

  if (response.status === 409) throw new ApiError("This request ID is already in use. Refresh and review the booking before retrying.", 409);

  if (!response.ok) throw new ApiError(`Could not reserve this request (${response.status}): ${await response.text()}. No Calendar action was started.`, 502);

}



export async function finishAutomationRequest(requestId: string, result: Record<string, unknown>) {

  const key = required(secretKey(), "SUPABASE_SECRET_KEY");

  const response = await fetch(`${supabaseUrl}/rest/v1/automation_requests?request_id=eq.${encodeURIComponent(requestId)}`, { method: "PATCH", headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify({ status: "completed", result }), cache: "no-store" });

  if (!response.ok || (await response.json()).length !== 1) throw new ApiError("The booking changed, but retry tracking could not be saved. Check the booking and n8n before another submission.", 502);

}



export async function workflow(path: string, data: Record<string, unknown>) {

  const base = required(process.env.N8N_WEBHOOK_BASE_URL || "", "N8N_WEBHOOK_BASE_URL").replace(/\/$/, "");

  const response = await fetch(`${base}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), cache: "no-store" });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) throw new ApiError(`Scheduling workflow failed (${response.status}). Check n8n and Calendar before retrying.`, 502);

  return result as Record<string, unknown>;

}



export function chicagoDay(value: string | Date) { return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value)); }

export function chicagoHour(value: string) { return new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value)); }

export function validateDate(date: string) {

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T12:00:00Z`)) || new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) !== date) throw new ApiError("Choose a valid date.", 400);

  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();

  if (weekday === 0 || weekday === 6) throw new ApiError("Appointments are available Monday through Friday.", 400);

  if (date < chicagoDay(new Date())) throw new ApiError("Choose today or a future date.", 400);

}



export async function deleteCancelledBooking(id: number) {

  const key = required(secretKey(), "SUPABASE_SECRET_KEY");

  const response = await fetch(`${supabaseUrl}/rest/v1/bookings?id=eq.${id}&status=eq.cancelled`, { method:"DELETE", headers:{apikey:key,Prefer:"return=representation"}, cache:"no-store" });

  if (!response.ok) throw new ApiError("This booking could not be deleted. Linked records may still require it.",409);

  const deleted = await response.json() as unknown[];

  if (deleted.length !== 1) throw new ApiError("The booking changed or was already removed. Refresh the list.",409);

}


export async function recentActivity() {
  return readQuery("automation_requests",new URLSearchParams({select:"request_id,action,status,updated_at,result",status:"eq.completed",order:"updated_at.desc",limit:"12"}));
}
