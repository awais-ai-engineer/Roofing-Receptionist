# Roofing Receptionist

Staff dashboard for roof inspections and callback requests. It reads existing Supabase `customers`, `bookings`, `callbacks`, and `automation_requests` records. Booking, availability, cancellation, rescheduling, and callback creation use the existing n8n webhooks. Completion and callback status updates write to Supabase on the server.

## Configuration

Copy `.env.example` to `.env.local` and provide the values. Use Supabase's publishable and secret API keys from Project Settings > API Keys. Keep the secret key server only; never put it in a `NEXT_PUBLIC_` variable. Configure authorized staff as Supabase Auth users and list their email addresses in `STAFF_ALLOWED_EMAILS` (comma separated). `N8N_WEBHOOK_BASE_URL` must end in `/webhook`, without a trailing slash. Set the same variables in Vercel only after local live checks pass.

| Variable | Source |
| --- | --- |
| `SUPABASE_URL` | Already filled with this project's URL; confirm in the Supabase Connect dialog. |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase Project Settings > API Keys > Publishable and secret API keys. |
| `SUPABASE_SECRET_KEY` | Secret key on the same page; server only. |
| `STAFF_ALLOWED_EMAILS` | Comma-separated addresses of authorized users in Supabase Authentication > Users. |
| `N8N_WEBHOOK_BASE_URL` | The common prefix of a Webhook node's Production URL in workflow `iuHRGdbnQ7UaZyvz`, ending in `/webhook`. |

Do not place keys in chat or commit `.env.local`. The file is ignored by Git. Restart the local server after editing it.

The secret key is used only in server route handlers. Staff must sign in before any read or action. The dashboard does not create or change database tables.

## Run

```bash
npm install
npm run dev
```

## Integration notes

- Booking references are displayed from existing numeric booking IDs as `RF_07` style IDs. Database IDs remain internal.
- A callback is shown against a booking only if its `booking_id` field explicitly identifies that booking. The current n8n callback workflow does not set this field, so newly recorded callbacks remain visible as unlinked requests in Callbacks.
- The current n8n management workflow uses name, phone, and current appointment to identify a booking. The server reserves each cancellation or rescheduling request ID in `automation_requests` before calling n8n. A repeat returns the saved result or stops for review when the outcome is uncertain; it does not send a second Calendar change. Booking and callback creation use n8n's existing request ID deduplication.
- The supplied SQL file contains functions, not table DDL. Live schema inspection and action testing require Supabase credentials, which are not included in this repository.
- Dashboard reads use a single projected customer query with embedded booking and callback relations, plus a lightweight one-row automation warning query. Large customer histories retain pagination at the API row limit. Staff actions look up records by indexed IDs instead of downloading tables. Responses remain private and uncached so Refresh reads current records.

