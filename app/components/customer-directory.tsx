"use client";
import { useState } from "react";
import { Icon } from "./brand";
import { Select } from "./select";
import styles from "../page.module.css";

type Customer = { id: string; name: string; phone: string; zip_code: string };
type Booking = { id: number; booking_id: string; customer_id: string; start_time: string; end_time: string; status: string };
type Callback = { id: string; customer_id: string; reason: string; status: string };
const label = (value: string) => value.replace(/\b\w/g, c => c.toUpperCase());
const date = (value: string) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
const time = (value: string) => new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit" }).format(new Date(value)).replace(":00", "");
const phoneText = (value: string) => { const d = value.replace(/\D/g, ""); return /^1\d{10}$/.test(d) ? `+1 (${d.slice(1,4)}) ${d.slice(4,7)}-${d.slice(7)}` : value; };
const phoneLink = (value: string) => `tel:${value.replace(/[^+\d]/g, "")}`;
const initials = (name: string) => name.trim().split(/\s+/).slice(0,2).map(s => s[0]).join("").toUpperCase();

export function CustomerDirectory({ customers, bookings, callbacks, onBooking, onCallback, onNewBooking, onNewCallback }: {
  customers: Customer[]; bookings: Booking[]; callbacks: Callback[];
  onBooking: (id: number) => void; onCallback: (id: string) => void;
  onNewBooking: (customer: Customer) => void; onNewCallback: (customer: Customer) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const upcoming = (customerId: string) => bookings.some(b => b.customer_id === customerId && ["confirmed", "rescheduled"].includes(b.status) && Date.parse(b.start_time) > Date.now());
  const pending = (customerId: string) => callbacks.filter(c => c.customer_id === customerId && c.status === "pending").length;
  const search = query.trim().toLowerCase(), digits = query.replace(/\D/g, "");
  const filtered = customers.filter(c => (!search || [c.name,c.phone,c.zip_code || ""].some(v => v.toLowerCase().includes(search)) || (digits.length >= 3 && c.phone.replace(/\D/g, "").includes(digits))) && (filter === "all" || filter === "upcoming" && upcoming(c.id) || filter === "callback" && pending(c.id) > 0)).sort((a,b) => a.name.localeCompare(b.name));
  const pages = Math.max(1, Math.ceil(filtered.length / 10)), current = Math.min(page, pages);
  const shown = filtered.slice((current-1)*10,current*10);
  const selected = customers.find(c => c.id === selectedId);
  const history = selected ? bookings.filter(b => b.customer_id === selected.id).sort((a,b) => Date.parse(b.start_time)-Date.parse(a.start_time)) : [];
  const requests = selected ? callbacks.filter(c => c.customer_id === selected.id) : [];
  return <>
    <section className={`${styles.panel} ${styles.directory}`}>
      <div className={styles.directoryHeading}><div><h2>Customer directory <span>{customers.length}</span></h2><p>Find contact details, inspections and follow-ups.</p></div><span className={styles.directoryNote}><Icon name="users" size={17}/>{customers.filter(c=>upcoming(c.id)).length} with upcoming inspections</span></div>
      <div className={styles.directoryToolbar}><label className={styles.directorySearch}><Icon name="search"/><span className={styles.sr}>Search customers by name, phone or ZIP</span><input value={query} placeholder="Search name, phone or ZIP" onChange={e=>{setQuery(e.target.value);setPage(1);}}/></label><div className={styles.directoryFilter}><Select label="Filter customer activity" value={filter} onChange={value=>{setFilter(value);setPage(1);}} options={[{value:"all",label:"All customers"},{value:"upcoming",label:"Upcoming inspection"},{value:"callback",label:"Needs callback"}]}/></div></div>
      <div className={`${styles.scroll} ${styles.customerScroll}`}><table><caption className={styles.sr}>Customer contact details and activity</caption><thead><tr><th scope="col">Customer</th><th scope="col">Phone number</th><th scope="col">ZIP code</th><th scope="col">Inspections</th><th scope="col">Callbacks</th><th scope="col"><span className={styles.sr}>Actions</span></th></tr></thead><tbody>{shown.map(c=>{const count=bookings.filter(b=>b.customer_id===c.id).length;const calls=callbacks.filter(r=>r.customer_id===c.id).length;return <tr key={c.id} className={selectedId===c.id?styles.highlight:""}><td><div className={styles.customerIdentity}><span className={styles.avatar} aria-hidden="true">{initials(c.name)}</span><button className={styles.customerName} onClick={()=>setSelectedId(c.id)}>{c.name}</button></div></td><td><a className={styles.phoneLink} href={phoneLink(c.phone)}><Icon name="phone" size={15}/>{phoneText(c.phone)}</a></td><td><span className={styles.zipText}>{c.zip_code || "—"}</span></td><td><span className={styles.countValue}>{count}</span></td><td><span className={styles.countValue}>{calls}</span>{pending(c.id)>0&&<span className={styles.pendingCount}>{pending(c.id)} pending</span>}</td><td><button className={styles.customerView} onClick={()=>setSelectedId(c.id)}>View history</button></td></tr>;})}</tbody></table></div>
      {!filtered.length&&<div className={styles.customerEmpty}><Icon name="users" size={30}/><h3>{customers.length?"No matching customers":"No customers yet"}</h3><p>{customers.length?"Try another name, phone number or filter.":"Customer records will appear here after a booking or callback request."}</p>{customers.length>0&&<button onClick={()=>{setQuery("");setFilter("all");}}>Clear filters</button>}</div>}
      <div className={styles.directoryFooter}><span>{filtered.length?`${(current-1)*10+1}–${Math.min(current*10,filtered.length)} of ${filtered.length} customers`:"0 customers"}</span><div><button disabled={current===1} onClick={()=>setPage(current-1)}>Previous</button><span>Page {current} of {pages}</span><button disabled={current===pages} onClick={()=>setPage(current+1)}>Next</button></div></div>
    </section>
    {selected&&<section className={`${styles.panel} ${styles.customerHistory}`} aria-label={`${selected.name} history`}><div className={styles.panelTitle}><div><span className={styles.eyebrow}>Customer history</span><h2>{selected.name}</h2><p><a href={phoneLink(selected.phone)}>{phoneText(selected.phone)}</a><span className={styles.historyDot}>·</span>ZIP {selected.zip_code || "—"}</p></div><button aria-label="Close customer history" onClick={()=>setSelectedId(null)}><Icon name="close"/></button></div><div className={styles.buttons}><button className={styles.primary} onClick={()=>onNewBooking(selected)}><Icon name="plus" size={17}/>New booking</button><button onClick={()=>onNewCallback(selected)}><Icon name="phone" size={17}/>Record callback</button></div><div className={styles.historyGrid}><div><h3>Inspections <span>{history.length}</span></h3>{history.length?history.map(b=><div className={styles.historyItem} key={b.id}><div><strong>{b.booking_id}</strong><p>{date(b.start_time)} · {time(b.start_time)}–{time(b.end_time)}</p><span className={`${styles.pill} ${styles[b.status] || ""}`}>{label(b.status)}</span></div><button className={styles.customerView} onClick={()=>onBooking(b.id)}>View booking</button></div>):<p className={styles.muted}>No inspections recorded.</p>}</div><div><h3>Callback requests <span>{requests.length}</span></h3>{requests.length?requests.map(c=><div className={styles.historyItem} key={c.id}><div><p>{c.reason}</p><span className={`${styles.pill} ${styles[c.status] || ""}`}>{label(c.status)}</span></div><button className={styles.customerView} onClick={()=>onCallback(c.id)}>Update status</button></div>):<p className={styles.muted}>No callback requests recorded.</p>}</div></div></section>}
  </>;
}
