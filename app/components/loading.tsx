import styles from "../page.module.css";

export function LoadingIndicator({ label = "Loading records…", mode = "workspace" }: { label?: string; mode?: "startup" | "workspace" | "modal" }) {
  return <div className={mode === "startup" ? styles.startupLoading : mode === "modal" ? styles.modalLoading : styles.workspaceLoading} role="status" aria-live="polite">
    {mode === "startup"&&<div className={styles.loadingSkeleton} aria-hidden="true"><div/><section><span/><article>{[0,1,2,3].map(i=><i key={i}/>)}</article><aside/><aside/></section></div>}<div className={styles.loadingContent}><span className={styles.loadingSpinner} aria-hidden="true"/><span>{label}</span></div>
  </div>;
}
