"use client";
import { useState } from "react";
import { DialogSurface } from "./dialog-surface";
import { Icon } from "./brand";
import { LoadingIndicator } from "./loading";
import styles from "../page.module.css";

type Booking = { booking_id: string; customer_name: string; customer_phone: string; zip_code: string; start_time: string; end_time: string; status: string };
type Callback = { reason: string; status: string };
type DrawerAction = "edit" | "delete" | "reschedule" | "cancel" | "complete" | "callback" | "callback-status";
const zone = "America/Chicago";
const date = (value: string) => new Intl.DateTimeFormat("en-US", { timeZone:zone, weekday:"long", month:"short", day:"numeric", year:"numeric" }).format(new Date(value));
const time = (value: string) => new Intl.DateTimeFormat("en-US", { timeZone:zone, hour:"numeric", minute:"2-digit" }).format(new Date(value)).replace(":00", "");
const label = (value: string) => value.replace(/\b\w/g,c=>c.toUpperCase());
const phone = (value: string) => { const d=value.replace(/\D/g,"");return /^1\d{10}$/.test(d)?`+1 (${d.slice(1,4)}) ${d.slice(4,7)}-${d.slice(7)}`:value; };

export function BookingDrawer({ booking, callback, loading = false, onClose, onAction }: {
  booking: Booking; callback?: Callback; loading?: boolean; onClose: () => void; onAction: (action: DrawerAction) => void;
}) {
  const [openedAt] = useState(() => Date.now());
  const active = ["confirmed","rescheduled"].includes(booking.status);
  const future = Date.parse(booking.start_time) > openedAt;
  return <DialogSurface drawer titleId="booking-drawer-title" onDismiss={onClose} locked={loading}>
    {loading&&<LoadingIndicator mode="modal" label="Updating booking…"/>}
    <header className={styles.drawerHeader}><div><span className={styles.drawerKicker}>Booking details <span>·</span> {booking.booking_id}</span><h2 id="booking-drawer-title">{booking.customer_name}</h2><span className={`${styles.pill} ${styles[booking.status]||""}`}>{label(booking.status)}</span></div><button type="button" className={styles.drawerClose} aria-label="Close booking details" onClick={onClose} disabled={loading} autoFocus><Icon name="close" size={20}/></button></header>
    <div className={styles.drawerBody}>
      <section className={styles.drawerSection}><h3><Icon name="calendar" size={17}/>Inspection</h3><div className={styles.drawerAppointment}><strong>{date(booking.start_time)}</strong><span>{time(booking.start_time)}–{time(booking.end_time)} <small>Central Time</small></span></div><dl className={styles.drawerFields}><dt>Service</dt><dd>Roof inspection</dd><dt>ZIP code</dt><dd>{booking.zip_code||"—"}</dd></dl></section>
      <section className={styles.drawerSection}><div className={styles.drawerSectionTitle}><h3><Icon name="users" size={17}/>Customer</h3><button className={styles.drawerSecondary} onClick={()=>onAction("edit")}>Edit details</button></div><dl className={styles.drawerFields}><dt>Name</dt><dd>{booking.customer_name}</dd><dt>Phone</dt><dd><a href={`tel:${booking.customer_phone.replace(/[^+\d]/g,"")}`}>{phone(booking.customer_phone)}</a></dd></dl></section>
      <section className={styles.drawerSection}><div className={styles.drawerSectionTitle}><h3><Icon name="phone" size={17}/>Staff callback</h3><span className={`${styles.pill} ${styles[callback?.status||""]||""}`}>{callback?label(callback.status):"Not requested"}</span></div>{callback?<><p className={styles.drawerReason}>{callback.reason}</p><button className={styles.drawerSecondary} onClick={()=>onAction("callback-status")}>Update callback status</button></>:<><p className={styles.drawerMuted}>No callback request is linked to this appointment.</p><button className={styles.drawerSecondary} onClick={()=>onAction("callback")}><Icon name="plus" size={16}/>Record callback request</button></>}<p className={styles.drawerHint}>Callback status tracks follow-up. It does not place a phone call.</p></section>
    </div>
    <footer className={styles.drawerFooter}>{active?<><span className={styles.drawerFooterLabel}>Manage inspection</span><button className={styles.drawerPrimary} onClick={()=>onAction("complete")}>Mark completed</button>{future&&<div className={styles.drawerActionPair}><button className={styles.drawerSecondary} onClick={()=>onAction("reschedule")}>Reschedule</button><button className={styles.drawerCancel} onClick={()=>onAction("cancel")}>Cancel booking</button></div>}{!future&&<p className={styles.drawerHint}>This appointment has already started. Contact staff for scheduling changes.</p>}</>:<p className={styles.drawerClosed}><Icon name="calendar" size={16}/>{booking.status==="completed"?"This inspection is completed.":booking.status==="cancelled"?"This booking is cancelled.":"This booking is not available for changes."}</p>}{booking.status==="cancelled"&&<button className={styles.drawerCancel} onClick={()=>onAction("delete")}>Delete booking</button>}</footer>
  </DialogSurface>;
}
