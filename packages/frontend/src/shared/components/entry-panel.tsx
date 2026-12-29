import { type ReactNode } from "react";
import { BrandMark } from "./brand-mark";
import styles from "./entry-panel.module.css";

export function EntryPanel({ title, children }: { title: string; children?: ReactNode }) {
  return <header className={styles.panel}>
    <div className={styles.identity}><BrandMark className="size-10" /><span>NEO Culture Tech</span></div>
    <h1>{title}</h1>
    <div className={styles.copy}>{children}</div>
  </header>;
}
