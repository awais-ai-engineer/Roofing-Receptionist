"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import styles from "./page.module.css";

import { Brand, Icon, type IconName } from "./components/brand";

import { CustomerDirectory } from "./components/customer-directory";

import { LoadingIndicator } from "./components/loading";

import { Select } from "./components/select";

import { BookingDrawer } from "./components/booking-drawer";

import { RecentActivity } from "./components/recent-activity";
import { WeekCalendar } from "./components/daily-workspace";
import { DialogSurface } from "./components/dialog-surface";



type R = Record<string, unknown>;

type Booking = R & { id: number; booking_id: string; customer_id: string; customer_name: string; customer_phone: string; zip_code: string; start_time: string; end_time: string; status: string };

type Callback = R & { id: string; customer_id: string; customer_name: string; customer_phone: string; reason: string; status: string; booking_id?: string | null; booking_link_unresolved?: boolean };

type Customer = R & { id: string; name: string; phone: string; zip_code: string };

type Data = { email: string; bookings: Booking[]; callbacks: Callback[]; customers: Customer[]; needsReview: boolean };

type Slot = { date: string; start_time: string; end_time: string };

type Action = "edit" | "delete" | "booking" | "reschedule" | "cancel" | "complete" | "callback" | "callback-status";

const zone = "America/Chicago";

const fmtDate = new Intl.DateTimeFormat("en-US", { timeZone: zone, month: "short", day: "numeric", year: "numeric" });

const fmtTime = new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit", hour12: true });

const fmtDay = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });

const day = (v: string | Date) => fmtDay.format(new Date(v));

const time = (v: string) => fmtTime.format(new Date(v)).replace(":00", "");

const when = (b: Booking) => `${fmtDate.format(new Date(b.start_time))} · ${time(b.start_time)}–${time(b.end_time)}`;

const title = (v: string) => v ? v.replaceAll("_", " ").replace(/\b\w/g, m => m.toUpperCase()) : "Not requested";

const tel = (v: string) => `tel:${v.replace(/[^+\d]/g, "")}`;

const displayPhone = (v: string) => { const d=v.replace(/\D/g, ""); return /^1\d{10}$/.test(d) ? `+1 (${d.slice(1,4)}) ${d.slice(4,7)}-${d.slice(7)}` : v; };

const phone = (v: string) => { const d = v.replace(/\D/g, ""); return d.length === 10 ? `+1${d}` : d.length === 11 && d.startsWith("1") ? `+${d}` : v; };

async function api(path: string, payload?: R, method = "POST") { const response = await fetch(path, payload ? { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) } : { cache: "no-store" }); const data = await response.json().catch(() => ({})); if (!response.ok) throw Object.assign(new Error(data.message || `Request failed (${response.status})`), { status: response.status }); return data; }



export default function Page() {

  const [data, setData] = useState<Data | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState(""), [notice, setNotice] = useState(""), [login, setLogin] = useState(false);

  const [now,setNow]=useState(0), [synced,setSynced]=useState<number|null>(null), [syncError,setSyncError]=useState(false);
  const refreshing=useRef(false);
  const [email, setEmail] = useState(""), [password, setPassword] = useState("");

  const [section, setSection] = useState("Overview"), [query, setQuery] = useState(""), [dateFilter, setDateFilter] = useState("all"), [filter, setFilter] = useState("all");

  const [selected, setSelected] = useState<Booking | null>(null), [action, setAction] = useState<Action | null>(null), [subject, setSubject] = useState<Callback | null>(null), [busy, setBusy] = useState(false);

  const [form, setForm] = useState({ name: "", phone: "", zip: "75001", date: "", reason: "", status: "pending" }), [slots, setSlots] = useState<Slot[]>([]), [slot, setSlot] = useState<Slot | null>(null), [confirmed, setConfirmed] = useState(false), [requestId, setRequestId] = useState("");

  async function load() { setLoading(true); setError(""); try { const next: Data = await api("/api/dashboard"); setData(next); setSynced(Date.now()); setNow(Date.now()); setSyncError(false); setSelected(old => next.bookings.find(b => b.id === old?.id) || null); setLogin(false); } catch (e) { if ((e as Error & {status?:number}).status === 401) { setError(""); setLogin(true); } else setError((e as Error).message); } finally { setLoading(false); } }

  useEffect(() => { void api("/api/dashboard").then((next: Data) => { setData(next); setSynced(Date.now()); setNow(Date.now()); setLogin(false); }).catch(e => { if (e.status === 401) { setError(""); setLogin(true); } else setError((e as Error).message); }).finally(() => setLoading(false)); }, []);

  const signedIn=Boolean(data)&&!login;
  useEffect(()=>{
    if(!signedIn)return;
    let disposed=false;
    async function sync(){
      if(document.visibilityState!=="visible"||refreshing.current||busy||action||loading)return;
      refreshing.current=true;
      try { const next:Data=await api("/api/dashboard"); if(!disposed){setData(next);setSelected(old=>next.bookings.find(b=>b.id===old?.id)||null);setSynced(Date.now()); setNow(Date.now());setSyncError(false);} }
      catch(e){if(!disposed){setSyncError(true);if((e as Error & {status?:number}).status===401)setLogin(true);}}
      finally{refreshing.current=false;}
    }
    const timer=setInterval(()=>{setNow(Date.now());void sync();},30000);
    const focus=()=>{setNow(Date.now());void sync();};
    window.addEventListener("focus",focus);document.addEventListener("visibilitychange",focus);
    return()=>{disposed=true;clearInterval(timer);window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",focus);};
  },[signedIn,busy,action,loading]);
  const bookings = data?.bookings || [], callbacks = data?.callbacks || [];

  const callbacksByBooking = useMemo(() => { const byBooking = new Map<string, Callback>(); for (const c of data?.callbacks || []) if (c.booking_id && !byBooking.has(c.booking_id)) byBooking.set(c.booking_id,c); return byBooking; }, [data]);

  const linked = (b: Booking) => callbacksByBooking.get(b.booking_id);

  const counts = { today: bookings.filter(b => ["confirmed","rescheduled"].includes(b.status) && day(b.start_time) === day(new Date())).length, upcoming: bookings.filter(b => ["confirmed","rescheduled"].includes(b.status) && new Date(b.start_time) > new Date()).length, pending: callbacks.filter(c => c.status === "pending").length, completed: bookings.filter(b => b.status === "completed").length };

  const shown = bookings.filter(b => { const q = query.toLowerCase().trim(); return (!q || [b.booking_id,b.customer_name,b.customer_phone].some(v => v.toLowerCase().includes(q))) && (dateFilter === "all" || dateFilter === "today" && day(b.start_time) === day(new Date()) || dateFilter === "upcoming" && new Date(b.start_time) >= new Date()) && (filter === "all" || filter === "callback" && linked(b)?.status === "pending" || filter === "completed" && b.status === "completed"); });

  function begin(next: Action, b?: Booking, c?: Callback) { setAction(next); setSubject(c || null); if (b) setSelected(b); setError(""); setNotice(""); setBusy(false); setConfirmed(false); setSlots([]); setSlot(null); setRequestId(crypto.randomUUID()); setForm({ name: b?.customer_name || c?.customer_name || "", phone: b?.customer_phone || c?.customer_phone || "", zip: b?.zip_code || "75001", date: "", reason: c?.reason || "", status: c?.status || "pending" }); }

  function change(key: keyof typeof form, value: string) { setForm(f => ({...f,[key]:value})); if (key === "date") { setSlots([]); setSlot(null); } }

  async function availability() { setBusy(true); setError(""); setNotice(""); try { const result = await api("/api/actions", { action:"availability", zip_code:form.zip, preferred_date:form.date }); const next = Array.isArray(result.slots) ? result.slots as Slot[] : []; setSlots(next); if (!next.length) setNotice(result.message || "No slots were returned."); } catch(e) { setError((e as Error).message); } finally { setBusy(false); } }

  async function save() { if (!action || busy) return; setBusy(true); setError(""); try { let payload: R = { action }; if (action === "booking") payload = { action, customer_name:form.name.trim(),customer_phone:phone(form.phone),zip_code:form.zip,preferred_date:slot?.date,start_time:slot?.start_time,request_id:requestId }; if (action === "reschedule" || action === "cancel") payload = { action,booking_id:selected?.booking_id,preferred_date:slot?.date,start_time:slot?.start_time,reason:form.reason,confirmed:true,request_id:requestId }; if (action === "complete") payload.booking_id = selected?.booking_id; if (action === "callback") payload = { action,customer_name:form.name.trim(),customer_phone:phone(form.phone),reason:form.reason.trim(),request_id:requestId }; if (action === "callback-status") payload = { action,callback_id:subject?.id,status:form.status }; if (action === "edit") payload = { action, booking_id:selected?.booking_id, customer_name:form.name.trim(), customer_phone:phone(form.phone), confirmed }; if (action === "delete") payload = { action, booking_id:selected?.booking_id, confirmed }; const result = await api("/api/actions",payload); setAction(null); setNotice(result.message || "The change was saved."); await load(); } catch(e) { setError((e as Error).message); } finally { setBusy(false); } }

  async function signIn(e: React.FormEvent) { e.preventDefault(); setBusy(true); setError(""); try { await api("/api/auth", {email,password}); setPassword(""); await load(); } catch(e) { setError((e as Error).message); } finally { setBusy(false); } }

  if (loading && !data) return <LoadingIndicator mode="startup" label="Loading your workspace…"/>;

  if (login) return <main className={styles.login}><form onSubmit={signIn}><div className={styles.loginBrand}><Brand/></div><div className={styles.loginIntro}><span className={styles.eyebrow}>Staff workspace</span><h1>Welcome back</h1><p>Sign in to manage inspections and follow-ups.</p></div><label>Email<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{error && <p className={styles.error} role="alert">{error}</p>}<button className={styles.primary} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button></form></main>;

  return <div className={styles.shell}><aside className={styles.sidebar}><Brand light/><nav aria-label="Main navigation">{[["Overview","home"],["Bookings","calendar"],["Calendar","calendar"],["Callbacks","phone"],["Customers","users"],["Recent activity","activity"]].map(([v,icon])=><button key={v} aria-current={section===v?"page":undefined} className={section===v?styles.active:""} onClick={()=>{setSection(v);setSelected(null);setError("");}}><Icon name={icon as IconName}/>{v}</button>)}</nav><div className={styles.profile}><span className={styles.staffAvatar} aria-hidden="true"><Icon name="users" size={19}/></span><div className={styles.staffIdentity}><strong>Staff account</strong><span title={data?.email}>{data?.email || "Signed in"}</span></div><button aria-label="Sign out" title="Sign out" onClick={async()=>{await api("/api/auth",{},"DELETE");setData(null);setLogin(true);}}><Icon name="logout" size={18}/></button></div></aside><main className={styles.main} aria-busy={loading}><header className={styles.header}><div><h1>{section}</h1><p>{section==="Overview"?"Your appointments and follow-ups, in one place.":section==="Bookings"?"Manage roof inspections and appointment changes.":section==="Calendar"?"Your inspection schedule, week by week.":section==="Recent activity"?"A clear record of recent scheduling activity.":section==="Callbacks"?"Track every callback request.":"Customer contact information and history."}</p></div><div className={styles.headerActions}><button className={styles.primary} onClick={()=>begin("booking")}><Icon name="plus" size={19}/>New booking</button><button onClick={()=>void load()} disabled={loading}><Icon name="refresh" size={18}/>Refresh</button></div></header>{error&&!action&&<div className={styles.error} role="alert">{error} <button onClick={()=>void load()}>Retry</button></div>}{notice&&!action&&<div className={styles.success} role="status">{notice}</div>}{loading&&<LoadingIndicator/>}{data&&<><div className={styles.syncStatus}><span className={syncError?styles.syncWarning:styles.syncDot}/>{syncError?"Automatic update paused. Use Refresh to retry.":synced?`Updated ${Math.max(0,Math.floor((now-synced)/60000))<1?"just now":`${Math.floor((now-synced)/60000)} min ago`} · Refreshes every 30 seconds`:"Connected"}</div>

  {section==="Overview"&&<><div className={styles.stats}>{[{label:"Today’s inspections",value:counts.today,icon:"calendar",note:"Scheduled for today"},{label:"Upcoming bookings",value:counts.upcoming,icon:"calendar",note:"Confirmed and rescheduled"},{label:"Pending callbacks",value:counts.pending,icon:"phone",note:"Awaiting staff follow-up"},{label:"Completed inspections",value:counts.completed,icon:"home",note:"All completed inspections"}].map(metric=><article key={metric.label}><div className={styles.metricHeading}><h2>{metric.label}</h2><span className={styles.metricIcon}><Icon name={metric.icon as IconName} size={17}/></span></div><strong>{metric.value}</strong><p>{metric.note}</p></article>)}</div>{data.needsReview&&<div className={styles.error} role="status">Some automation requests need review in n8n or Supabase. Refresh after resolving them.</div>}</>}

  {(section==="Overview"||section==="Bookings")&&<section className={`${styles.panel} ${styles.appointments}`}><div className={styles.appointmentsHeading}><div><h2>Appointments &amp; callbacks</h2><p>Review inspections and keep every follow-up on track.</p></div><span className={styles.recordCount}>{shown.length} {shown.length===1?"appointment":"appointments"}</span></div><div className={styles.toolbar}><label className={styles.search}><Icon name="search" size={18}/><span className={styles.sr}>Search name, phone or booking ID</span><input placeholder="Search name, phone or booking ID" value={query} onChange={e=>setQuery(e.target.value)}/></label><Select label="Appointment dates" value={dateFilter} onChange={setDateFilter} options={[{value:"all",label:"All dates"},{value:"today",label:"Today"},{value:"upcoming",label:"Upcoming"}]}/><div className={styles.tabs} role="group" aria-label="Filter appointments">{[["all","All appointments"],["callback","Needs callback"],["completed","Completed"]].map(([v,l])=><button key={v} className={filter===v?styles.selectedTab:""} onClick={()=>setFilter(v)}>{l}</button>)}</div></div><div className={styles.scroll}><table><thead><tr><th>Booking ID</th><th>Customer</th><th>Appointment</th><th>Booking status</th><th>Callback status</th><th>Actions</th></tr></thead><tbody>{shown.map(b=><tr key={b.id} className={selected?.id===b.id?styles.highlight:""}><td><span className={styles.bookingReference}>{b.booking_id}</span></td><td><strong className={styles.bookingCustomer}>{b.customer_name}</strong><a className={styles.bookingPhone} href={tel(b.customer_phone)}>{displayPhone(b.customer_phone)}</a></td><td><span className={styles.appointmentDate}>{fmtDate.format(new Date(b.start_time))}</span><span className={styles.appointmentTime}>{time(b.start_time)}–{time(b.end_time)}</span></td><td><span className={`${styles.pill} ${styles[b.status]||""}`}>{title(b.status)}</span></td><td><span className={`${styles.pill} ${styles[linked(b)?.status||""]||""}`}>{title(linked(b)?.status||"")}</span></td><td><button className={styles.small} onClick={()=>setSelected(b)}>View details</button></td></tr>)}</tbody></table></div>{!shown.length&&<p className={styles.empty}>No appointments match these filters.</p>}</section>}

  {section==="Recent activity"&&<RecentActivity refreshKey={synced}/>}
  {section==="Calendar"&&<section className={`${styles.panel} ${styles.appointments}`}><div className={styles.appointmentsHeading}><div><h2>Inspection calendar</h2><p>Select an appointment to view details or manage the booking.</p></div></div><WeekCalendar bookings={bookings} now={now} onBooking={id=>{const b=bookings.find(b=>b.id===id);if(b)setSelected(b);}}/></section>}
  {(section==="Overview"||section==="Bookings"||section==="Calendar")&&selected&&<BookingDrawer booking={selected} callback={linked(selected)} loading={loading} onClose={()=>setSelected(null)} onAction={next=>begin(next,selected,linked(selected))}/>}

  {section==="Callbacks"&&<section className={styles.panel}><div className={styles.panelTitle}><h2>Callback requests</h2><button className={styles.primary} onClick={()=>begin("callback")}>Record callback</button></div>{callbacks.length?<div className={styles.cards}>{callbacks.map(c=><article key={c.id}><div><h3>{c.customer_name}</h3><a href={tel(c.customer_phone)}>{c.customer_phone}</a><p>{c.reason}</p><small>{c.booking_id?`Linked to ${c.booking_id}`:c.booking_link_unresolved?"Booking link needs review":"No linked booking"}</small></div><div><span className={`${styles.pill} ${styles[c.status]||""}`}>{title(c.status)}</span><button className={styles.small} onClick={()=>begin("callback-status",undefined,c)}>Update status</button></div></article>)}</div>:<p className={styles.empty}>No callback requests have been recorded.</p>}</section>}

  {section==="Customers"&&<CustomerDirectory customers={data.customers} bookings={bookings} callbacks={callbacks} onBooking={id=>{const b=bookings.find(b=>b.id===id);if(b){setSelected(b);setSection("Bookings");}}} onCallback={id=>{const c=callbacks.find(c=>c.id===id);if(c)begin("callback-status",undefined,c);}} onNewBooking={c=>{begin("booking");setForm(f=>({...f,name:c.name,phone:c.phone,zip:c.zip_code||"75001"}));}} onNewCallback={c=>{setSelected(null);begin("callback");setForm(f=>({...f,name:c.name,phone:c.phone}));}}/>}

  </>}<footer>All appointment times are Central Time · Mon–Fri, 10 AM–5 PM · ZIP 75001</footer></main>

  {action&&<DialogSurface titleId="modal-title" onDismiss={()=>setAction(null)} locked={busy}>{busy&&<LoadingIndicator mode="modal" label="Processing your request…"/>}<div className={styles.panelTitle}><h2 id="modal-title">{({edit:"Edit customer details",delete:"Delete cancelled booking",booking:"New booking",reschedule:"Reschedule inspection",cancel:"Cancel booking",complete:"Mark completed",callback:"Record callback request","callback-status":"Update callback status"} as Record<Action,string>)[action]}</h2><button aria-label="Close form" onClick={()=>setAction(null)} disabled={busy}>×</button></div>{(action==="booking"||action==="callback"||action==="edit")&&<div className={styles.formRow}><label>Customer name<input autoFocus value={form.name} onChange={e=>change("name",e.target.value)}/></label><label>Phone number<input type="tel" value={form.phone} onChange={e=>change("phone",e.target.value)} placeholder="+1 214 555 0123"/></label></div>}{action==="booking"&&<label>ZIP code<input value={form.zip} onChange={e=>change("zip",e.target.value)} inputMode="numeric" maxLength={5}/></label>}{action==="edit"&&<p className={styles.muted}>Updates this customer’s contact details across all bookings and callbacks. Existing Calendar notes are kept. Use Reschedule to change the appointment time.</p>}{action==="delete"&&<p className={styles.muted}>Permanently delete {selected?.booking_id}? This cancelled booking will be removed. The customer and callback records will be kept. This cannot be undone.</p>}{action==="reschedule"&&<p className={styles.current}>Current appointment: {selected&&when(selected)}</p>}{(action==="booking"||action==="reschedule")&&<><div className={styles.formRow}><label>Preferred date<input type="date" min={day(new Date())} value={form.date} onChange={e=>change("date",e.target.value)}/></label><button onClick={()=>void availability()} disabled={busy||!form.date||form.zip!=="75001"}>Check availability</button></div>{slots.length>0&&<fieldset className={styles.slots}><legend>Available one-hour slots</legend>{slots.map((s,i)=><label key={`${s.date}-${s.start_time}-${i}`}><input type="radio" name="slot" checked={slot===s} onChange={()=>setSlot(s)}/>{s.date} · {s.start_time}–{s.end_time} CT</label>)}</fieldset>}</>}{(action==="cancel"||action==="callback")&&<label>{action==="cancel"?"Cancellation reason (optional)":"Reason for callback"}<textarea value={form.reason} onChange={e=>change("reason",e.target.value)}/></label>}{action==="callback-status"&&<div className={styles.selectField}><span>Callback status</span><Select label="Callback status" value={form.status} onChange={value=>change("status",value)} disabled={busy} fullWidth options={[{value:"pending",label:"Pending",tone:"pending"},{value:"contacted",label:"Contacted",tone:"contacted"},{value:"closed",label:"Closed",tone:"closed"}]}/></div>}{["booking","reschedule","cancel","complete","edit","delete"].includes(action)&&<label className={styles.confirm}><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{action==="delete"?"I understand this permanently deletes the cancelled booking.":action==="edit"?"I verified the updated contact details.":<>I confirmed this {action==="complete"?"inspection is complete":"change with the customer"}.</>}</label>}{action==="callback"&&selected&&<p className={styles.muted}>This will be saved as a separate callback request for this customer.</p>}{error&&<p className={styles.error} role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}<div className={styles.modalActions}><button onClick={()=>setAction(null)} disabled={busy}>Back</button><button className={action==="cancel"||action==="delete"?styles.danger:styles.primary} disabled={busy||["booking","reschedule","cancel","complete","edit","delete"].includes(action)&&!confirmed||(action==="booking"||action==="reschedule")&&!slot||action==="booking"&&(!form.name.trim()||!/^\+1\d{10}$/.test(phone(form.phone))||form.zip!=="75001")||action==="edit"&&(!form.name.trim()||!/^\+1\d{10}$/.test(phone(form.phone)))||action==="callback"&&(!form.name.trim()||!/^\+1\d{10}$/.test(phone(form.phone))||!form.reason.trim())} onClick={()=>void save()}>{busy?"Processing…":action==="delete"?"Delete booking":action==="cancel"?"Confirm cancellation":action==="booking"?"Confirm booking":action==="reschedule"?"Confirm reschedule":"Save change"}</button></div></DialogSurface>}

  </div>;

}


