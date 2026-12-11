import { readFileSync } from "node:fs";

const env = Object.fromEntries(readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/).map(line => {
  const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
  return match ? [match[1], match[2].trim().replace(/^['"]|['"]$/g, "")] : ["", ""];
}));
const base = env.SUPABASE_URL;
const key = env.SUPABASE_SECRET_KEY;
if (!base || !key) throw new Error("Supabase configuration is missing.");
const response = await fetch(`${base}/rest/v1/`, { headers: { apikey: key, Accept: "application/openapi+json", "User-Agent": "RoofingReceptionistServer/1.0" } });
if (!response.ok) {
  const body = await response.json().catch(() => ({}));
  throw new Error(`Schema request failed (${response.status}): ${body.message || "No details"}`);
}
const schema = await response.json();
for (const table of ["customers", "bookings", "callbacks", "automation_requests"]) {
  const def = schema.definitions?.[table];
  if (!def) { console.log(`${table}: absent from API schema`); continue; }
  const columns = Object.entries(def.properties || {}).map(([name, value]) => `${name}:${value.type || "unknown"}`);
  console.log(`${table}: ${columns.join(", ")}`);
  const count = await fetch(`${base}/rest/v1/${table}?select=*&limit=0`, { headers: { apikey: key, Prefer: "count=exact", "User-Agent": "RoofingReceptionistServer/1.0" } });
  console.log(`${table} count: ${count.ok ? count.headers.get("content-range") : `HTTP ${count.status}`}`);
  if (table === "bookings") {
    const records = await fetch(`${base}/rest/v1/bookings?select=id,booking_id,status,start_time&order=id.asc`, { headers: { apikey: key, "User-Agent": "RoofingReceptionistServer/1.0" } });
    if (records.ok) console.log(`bookings (no customer data): ${JSON.stringify(await records.json())}`);
  }
  if (table === "callbacks") {
    const records = await fetch(`${base}/rest/v1/callbacks?select=booking_id,status&order=created_at.asc`, { headers: { apikey: key, "User-Agent": "RoofingReceptionistServer/1.0" } });
    if (records.ok) console.log(`callbacks (no customer data): ${JSON.stringify(await records.json())}`);
  }
  if (table === "automation_requests") {
    const records = await fetch(`${base}/rest/v1/automation_requests?select=request_id,action,status&order=created_at.asc`, { headers: { apikey: key, "User-Agent": "RoofingReceptionistServer/1.0" } });
    if (records.ok) console.log(`automation statuses: ${(await records.json()).map(r => `${r.action}:${r.status}`).join(", ")}`);
  }
}
