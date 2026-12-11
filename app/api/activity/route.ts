import { fail, recentActivity, staff } from "../../lib/server";

export async function GET() {
  try {
    await staff();
    const records = await recentActivity();
    const activity = records.map(row => {
      const result = row.result as Record<string,unknown> | null;
      return { id:row.request_id, action:row.action, at:row.updated_at, booking_id:typeof result?.booking_id === "string" ? result.booking_id : null };
    });
    return Response.json({activity},{headers:{"Cache-Control":"private, no-store"}});
  } catch(error) { return fail(error); }
}
