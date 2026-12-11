"use client";
import { useState } from "react";
import styles from "./daily-workspace.module.css";

export type WorkspaceBooking = { id:number; booking_id:string; customer_name:string; start_time:string; end_time:string; status:string };
const zone="America/Chicago";
export const localDay=(value:string|number)=>new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(value));
const clock=(value:string)=>new Intl.DateTimeFormat("en-US",{timeZone:zone,hour:"numeric",minute:"2-digit"}).format(new Date(value));
export function WeekCalendar({bookings,now,onBooking}:{bookings:WorkspaceBooking[];now:number;onBooking:(id:number)=>void}) {
  const [offset,setOffset]=useState(0);
  const today=localDay(now);
  const anchor=new Date(today+"T12:00:00Z");
  const weekday=anchor.getUTCDay();
  anchor.setUTCDate(anchor.getUTCDate()-((weekday+6)%7)+offset*7);
  const days=Array.from({length:5},(_,i)=>{const d=new Date(anchor);d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10);});
  const inWeek=bookings.filter(b=>days.includes(localDay(b.start_time)));
  return <div className={styles.calendar}><div className={styles.calendarNav}><div><strong>{new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",timeZone:"UTC"}).format(anchor)} – {new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(days[4]+"T12:00:00Z"))}</strong><small>Weekly schedule <span>·</span> Central Time</small></div><div className={styles.weekControls} role="group" aria-label="Choose calendar week"><button title="Previous week" aria-label="Previous week" onClick={()=>setOffset(v=>v-1)}><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m12 5-5 5 5 5"/></svg></button><button className={styles.thisWeek} onClick={()=>setOffset(0)}>This week</button><button title="Next week" aria-label="Next week" onClick={()=>setOffset(v=>v+1)}><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="m8 5 5 5-5 5"/></svg></button></div></div><div className={styles.calendarScroll}><div className={styles.weekGrid}><div className={styles.corner}>CT</div>{days.map(d=><div key={d} className={`${styles.dayHeader} ${d===today?styles.today:""}`}>{new Intl.DateTimeFormat("en-US",{weekday:"short",timeZone:"UTC"}).format(new Date(d+"T12:00:00Z"))}<strong>{d.slice(-2)}</strong></div>)}{Array.from({length:7},(_,i)=>i+10).map(hour=><div className={styles.hourRow} key={hour}><div className={styles.hour}>{hour===12?"12 PM":hour>12?`${hour-12} PM`:`${hour} AM`}</div>{days.map(d=><div className={styles.cell} key={d}>{inWeek.filter(b=>localDay(b.start_time)===d&&Number(new Intl.DateTimeFormat("en-GB",{timeZone:zone,hour:"2-digit",hour12:false}).format(new Date(b.start_time)))===hour).map(b=><button key={b.id} aria-label={`${b.customer_name}, ${clock(b.start_time)}, ${b.status}`} title={`${b.booking_id} · ${b.status}`} className={`${styles.event} ${b.status==="cancelled"?styles.cancelled:b.status==="completed"?styles.completed:""}`} onClick={()=>onBooking(b.id)}><strong>{b.customer_name}</strong><small>{clock(b.start_time)} · {b.booking_id}</small><small>{b.status}</small></button>)}</div>)}</div>)}</div></div><div className={styles.calendarFooter}><span>{inWeek.length} {inWeek.length===1?"appointment":"appointments"} this week</span><span>Mon–Fri · 10 AM–5 PM</span></div></div>;
}
