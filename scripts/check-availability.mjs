import { readFileSync } from "node:fs";

const env = Object.fromEntries(readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/).map(line => {
  const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
  return match ? [match[1], match[2].trim().replace(/^['"]|['"]$/g, "")] : ["", ""];
}));
for (const check of [
  { name: "weekday", zip_code: "75001", preferred_date: "2027-01-15" },
  { name: "observed holiday", zip_code: "75001", preferred_date: "2027-01-01" },
  { name: "weekend", zip_code: "75001", preferred_date: "2027-01-16" },
  { name: "outside ZIP", zip_code: "75002", preferred_date: "2027-01-15" },
]) {
  const response = await fetch(`${env.N8N_WEBHOOK_BASE_URL.replace(/\/$/, "")}/roofing/check-availability`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ zip_code: check.zip_code, preferred_date: check.preferred_date }) });
  const result = await response.json().catch(() => ({}));
  const slots = Array.isArray(result.slots) ? result.slots : [];
  const valid = check.name === "outside ZIP" ? result.status === "outside_service_area" : check.name === "observed holiday" || check.name === "weekend" ? slots.every(s => s.date !== check.preferred_date) : slots.length > 0;
  console.log(`${check.name}: HTTP ${response.status}, status=${result.status || "missing"}, slots=${slots.length}, rule=${valid ? "pass" : "FAIL"}`);
  if (!response.ok || !valid) process.exitCode = 1;
}
