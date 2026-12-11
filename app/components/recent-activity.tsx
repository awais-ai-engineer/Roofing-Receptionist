"use client";
import { useEffect, useState } from "react";
import { LoadingIndicator } from "./loading";
import styles from "../page.module.css";

type Event = {id:string;action:string;at:string;booking_id:string|null};
const labels:Record<string,string>={booking:"Inspection booked",book:"Inspection booked",cancel:"Booking cancelled",reschedule:"Inspection rescheduled",callback:"Callback requested",request_callback:"Callback requested"};
export function RecentActivity({refreshKey}:{refreshKey:number|null}) {
  const [events,setEvents]=useState<Event[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState("");
  useEffect(()=>{
    let disposed=false,inFlight=false;
    const controller=new AbortController();
    async function load(){
      if(inFlight||document.visibilityState!=="visible")return;
      inFlight=true;
      try{const r=await fetch("/api/activity",{cache:"no-store",signal:controller.signal});const data=await r.json();if(!r.ok)throw new Error(data.message||"Activity could not be loaded.");if(!disposed){setEvents(data.activity);setError("");}}
      catch(e){if(!disposed)setError((e as Error).message);}
      finally{inFlight=false;if(!disposed)setLoading(false);}
    }
    void load();
    return()=>{disposed=true;controller.abort();};
  },[refreshKey]);
  return <section className={`${styles.panel} ${styles.appointments}`} aria-busy={loading}><div className={styles.appointmentsHeading}><div><h2>Activity history</h2><p>Recent booking and callback updates · Central Time</p></div><span className={styles.recordCount}>{events.length} {events.length===1?"event":"events"}</span></div>{loading&&<LoadingIndicator/>}{error&&<p className={styles.error} role="alert">{error} Use Refresh to retry.</p>}{!loading&&events.length>0&&<ol className={styles.activityHistory}>{events.map(event=><li key={event.id}><span className={`${styles.activityMarker} ${styles[`activity_${event.action}`]||""}`} aria-hidden="true"/><div className={styles.activityCopy}><strong>{labels[event.action]||event.action.replaceAll("_"," ")}</strong><span className={styles.activityReference}>{event.booking_id?<><span className={styles.referenceIcon} aria-hidden="true">#</span>{event.booking_id}</>:"Callback request"}</span></div><time dateTime={event.at}>{new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(event.at))}</time></li>)}</ol>}{!loading&&!error&&!events.length&&<p className={styles.empty}>No recorded activity yet.</p>}<p className={styles.activityNote}>Showing completed booking and callback actions.</p></section>;
}
