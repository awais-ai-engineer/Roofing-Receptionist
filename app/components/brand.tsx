import type { CSSProperties } from "react";

export type IconName = "activity" | "home" | "calendar" | "phone" | "users" | "refresh" | "plus" | "logout" | "search" | "close";
const paths: Record<IconName, React.ReactNode> = {
  activity: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  home: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1Z" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18m-13 5h2m4 0h2"/></>,
  phone: <path d="m7 3-3 1c-2 1 0 7 5 12s11 7 12 5l1-3-5-3-2 2c-3-1-6-4-7-7l2-2Z"/>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/></>,
  refresh: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 8a7 7 0 0 1 11.5-3L20 8M4 16l2.9 3A7 7 0 0 0 18.4 16"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  logout: <><path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4m6-12 4 4-4 4m-7-4h11"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  close: <path d="m6 6 12 12M6 18 18 6"/>,
};
export function Icon({ name, size = 20, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, ...style }}>{paths[name]}</svg>;
}
export function Brand({ light = false }: { light?: boolean }) {
  return <div className={`brand-lockup${light ? " brand-light" : ""}`}>
    <span className="brand-symbol"><svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M6 21 24 7l18 14" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M12 23v15a3 3 0 0 0 3 3h18a3 3 0 0 0 3-3V23" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/><path d="M18 29v-2a6 6 0 0 1 12 0v2m-12 0v6m12-6v6m0 0c0 3-3 3-6 3" stroke="#2dd4bf" strokeWidth="3" strokeLinecap="round"/></svg></span>
    <span className="brand-wordmark"><strong>Roofing</strong><span>Receptionist</span></span>
  </div>;
}
