# Roofing Receptionist

Staff dashboard for roof inspections and callback requests. It reads existing Supabase `customers`, `bookings`, `callbacks`, and `automation_requests` records. Booking, availability, cancellation, rescheduling, and callback creation use the existing n8n webhooks. Completion and callback status updates write to Supabase on the server.

## Project highlights

- **Built:** A voice receptionist for inspection availability, booking, rescheduling, cancellation, and callbacks, with a staff dashboard.
- **Stack:** ElevenLabs, n8n, Google Calendar, Next.js, TypeScript, and Supabase.
- **Engineering:** Rechecks the selected slot before booking. The dashboard tracks request IDs and stops for review when an appointment change has an uncertain outcome.
- **Validation:** 21 simulated dashboard API scenarios passed. Separately, reviewed browser-call logs showed a demo booking returned a calendar event ID and a failed callback was reported as unsaved. [Case study](https://awais.one/?case=roofing)

## Workflow walkthrough

These screenshots are focused crops of the production n8n workflow. Each section shows one workflow area and explains what that part does.

### 1. Check availability

<p align="center"><img src="docs/workflows/availability.png" alt="Availability workflow: validate request, search eligible slots, check Google Calendar, and return available choices" width="100%"></p>

The workflow validates the ZIP code and date, then searches up to seven days from the requested date. It considers one-hour inspection slots from 10 AM to 5 PM Central Time, skips weekends and US federal holidays (including observed days), and checks each candidate against Google Calendar. It returns up to three available choices, or asks for another date when none are open.

### 2. Book an inspection

<p align="center"><img src="docs/workflows/booking.png" alt="Booking workflow: validate customer details, make retries safe, verify the slot, create a Calendar event, and save the booking" width="100%"></p>

After the caller confirms their name, phone number, ZIP code, date, and time, the workflow validates the details and checks the request ID for a prior attempt. It checks the selected slot again before creating the Google Calendar event. Then it assigns a readable `RF_` booking reference, saves the booking in Supabase, and returns the outcome. A repeated request uses the existing result instead of creating another appointment.

### 3. Cancel or reschedule

<p align="center"><img src="docs/workflows/appointment-changes.png" alt="Booking management workflow: find the appointment, require confirmation, apply a cancellation or reschedule, and save the change" width="100%"></p>

Staff or the caller identifies the appointment using the customer details and existing slot. The workflow requires explicit confirmation before changing it. Cancellation removes the Calendar event; rescheduling first checks the replacement slot and only moves the event when that time is free. The resulting booking status and appointment time are then saved to Supabase.

### 4. Record a callback

<p align="center"><img src="docs/workflows/callbacks.png" alt="Callback workflow: validate the request, prevent duplicate submissions, save it, and return confirmation" width="100%"></p>

The workflow checks the caller's name, US callback number, and reason, then uses the request ID to avoid saving the same callback twice. It records the request in Supabase and confirms success only after the save succeeds. A callback is associated with a booking only when a booking link is explicitly provided; otherwise it appears as an unlinked callback request for staff.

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

