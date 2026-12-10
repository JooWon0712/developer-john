import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { getLocalizedServices, type Service } from "@/data/catalog";
import { localizePath, type Language } from "@/lib/i18n";
import styles from "./service-card.module.css";

export function ServiceCard({ service, language }: { service: Service; language: Language }) {
  const entry = getLocalizedServices(language, [service])[0];
  const english = language === "en";
  const content = <div className={styles.content}>
      <h3>{entry.topic}</h3>
      <p className={styles.feature}>{entry.title}</p>
      <p className={styles.description}>{entry.description}</p>
      {entry.platform && <small>{entry.platform}</small>}
      {entry.id === "the-division-2" && <small>{english ? "No account needed · Progress saved in your browser" : "로그인 없이 이용 · 기록은 내 브라우저에 저장"}</small>}
  </div>;
  if ("links" in entry) {
    return <article className={styles.card} id={entry.directory}>
      {content}
      <div className={styles.links}>
        {entry.links.map(link => <a key={link.href} href={link.href}>{link.label[language]} <span aria-hidden="true">↗</span></a>)}
      </div>
    </article>;
  }
  const body = <>
    {content}
    <span className={styles.action}>{entry.status === "ready" ? <ArrowRight width={22} height={22} /> : english ? "Coming soon" : "준비 중"}</span>
  </>;
  return entry.status === "ready"
    ? <Link className={styles.card} href={localizePath(entry.href, language)}>{body}</Link>
    : <article className={styles.card}>{body}</article>;
}
