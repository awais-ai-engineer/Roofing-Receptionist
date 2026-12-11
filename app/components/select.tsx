"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import styles from "./select.module.css";

type Option = { value: string; label: string; tone?: "pending" | "contacted" | "closed" };
export function Select({ value, onChange, options, label, disabled = false, fullWidth = false }: {
  value: string; onChange: (value: string) => void; options: Option[]; label: string; disabled?: boolean; fullWidth?: boolean;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false), [active, setActive] = useState(0);
  const typed = useRef({ text: "", time: 0 });
  const selected = Math.max(0, options.findIndex(o => o.value === value));
  function close() { menu.current?.hidePopover(); setOpen(false); }
  function show(index = selected) {
    if (disabled || !options.length) return;
    const button = trigger.current, popup = menu.current;
    if (!button || !popup) return;
    const rect = button.getBoundingClientRect();
    const availableBelow = innerHeight - rect.bottom - 12, availableAbove = rect.top - 12;
    const up = availableBelow < Math.min(options.length * 42 + 12, 230) && availableAbove > availableBelow;
    popup.style.width = `${Math.min(rect.width, innerWidth - 24)}px`;
    popup.style.left = `${Math.max(12, Math.min(rect.left, innerWidth - rect.width - 12))}px`;
    popup.style.maxHeight = `${Math.max(50, Math.min(264, up ? availableAbove : availableBelow))}px`;
    popup.style.top = up ? "auto" : `${rect.bottom + 6}px`;
    popup.style.bottom = up ? `${innerHeight - rect.top + 6}px` : "auto";
    setActive(index);
    popup.showPopover();
    setOpen(true);
  }
  function choose(index: number) { onChange(options[index].value); close(); trigger.current?.focus(); }
  function keyboard(e: KeyboardEvent<HTMLButtonElement>) {
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      const next = e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : open ? (active + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length : selected;
      if (open) setActive(next); else show(next);
    } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (open) choose(active); else show(); }
    else if (e.key === "Escape" && open) { e.preventDefault(); close(); }
    else if (e.key === "Tab" && open) close();
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now(); typed.current = { text: (now - typed.current.time < 700 ? typed.current.text : "") + e.key.toLowerCase(), time: now };
      const index = options.findIndex(o => o.label.toLowerCase().startsWith(typed.current.text));
      if (index >= 0) { if (open) setActive(index); else show(index); }
    }
  }
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => { if (event.target instanceof Node && menu.current?.contains(event.target)) return; menu.current?.hidePopover(); setOpen(false); };
    window.addEventListener("resize", dismiss); window.addEventListener("scroll", dismiss, true);
    return () => { window.removeEventListener("resize", dismiss); window.removeEventListener("scroll", dismiss, true); };
  }, [open]);
  useEffect(() => { if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: "nearest" }); }, [active, open, id]);
  return <div className={`${styles.root}${fullWidth ? ` ${styles.fullWidth}` : ""}`}>
    <button ref={trigger} type="button" className={`${styles.trigger}${open ? ` ${styles.open}` : ""}`} role="combobox" popoverTarget={`${id}-menu`} aria-label={label} aria-expanded={open} aria-haspopup="listbox" aria-controls={`${id}-menu`} aria-activedescendant={open ? `${id}-option-${active}` : undefined} disabled={disabled} onClick={e=>{e.preventDefault();if(open)close();else show();}} onKeyDown={keyboard} onBlur={()=>{if(open)close();}}>
      <span className={styles.value}>{options[selected]?.tone&&<span className={`${styles.dot} ${styles[options[selected].tone!]}`} aria-hidden="true"/>}{options[selected]?.label || "Select an option"}</span>
      <svg className={styles.chevron} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m7 10 5 5 5-5" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </button>
    <div ref={menu} id={`${id}-menu`} popover="auto" className={styles.menu} role="listbox" aria-label={label} onToggle={e=>setOpen(e.newState === "open")}>
      {options.map((option,index)=><div key={option.value} id={`${id}-option-${index}`} role="option" aria-selected={value===option.value} className={`${styles.option}${active===index ? ` ${styles.highlighted}` : ""}${value===option.value ? ` ${styles.selected}` : ""}`} onPointerDown={e=>e.preventDefault()} onPointerMove={()=>setActive(index)} onClick={()=>choose(index)}>
        <span className={styles.value}>{option.tone&&<span className={`${styles.dot} ${styles[option.tone]}`} aria-hidden="true"/>}{option.label}</span>
        {value===option.value&&<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round"/></svg>}
      </div>)}
    </div>
  </div>;
}
