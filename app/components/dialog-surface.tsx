"use client";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "../page.module.css";

export function DialogSurface({ children, titleId, onDismiss, drawer = false, locked = false }: {
  children: ReactNode; titleId: string; onDismiss: () => void; drawer?: boolean; locked?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = "hidden";
    el?.showModal();
    return () => {
      el?.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={dialog} className={drawer ? styles.drawerSurface : `${styles.modal} ${styles.actionDialog}`} aria-labelledby={titleId} aria-busy={locked} onCancel={e=>{e.preventDefault();if(!locked)onDismiss();}} onPointerDown={e=>{
    if (locked || e.target !== e.currentTarget) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) onDismiss();
  }}>{children}</dialog>;
}
