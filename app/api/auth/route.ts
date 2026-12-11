import { cookies } from "next/headers";
import { ApiError, fail, required, supabaseUrl } from "../../lib/server";

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) throw new ApiError("Enter your email and password.", 400);
    const key = required(process.env.SUPABASE_PUBLISHABLE_KEY || "", "SUPABASE_PUBLISHABLE_KEY");
    const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }), cache: "no-store" });
    if (!response.ok) throw new ApiError("Sign-in failed. Check your email and password.", 401);
    const session = await response.json();
    const allowed = (process.env.STAFF_ALLOWED_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
    if (!allowed.length) throw new ApiError("STAFF_ALLOWED_EMAILS is not configured on the server.", 503);
    if (!allowed.includes(String(session.user?.email || "").toLowerCase())) throw new ApiError("This account is not authorized for the staff dashboard.", 403);
    const jar = await cookies();
    jar.set("rr_access", session.access_token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: session.expires_in });
    jar.set("rr_refresh", session.refresh_token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return Response.json({ email: session.user.email });
  } catch (e) { return fail(e); }
}

export async function DELETE() {
  const jar = await cookies(); jar.delete("rr_access"); jar.delete("rr_refresh"); return Response.json({ ok: true });
}
