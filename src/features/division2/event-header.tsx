import type { ReactNode } from "react";
import { SharePageButton } from "@/components/share-page-button";
import { siteUrl } from "@/lib/site";
import type { Division2Language } from "./event-guides";
import { EventPeriod } from "./event-period";
import styles from "./red-moon/red-moon.module.css";

const copy = {
  ko: { browse: "보상 살펴보기 ↓", official: "Ubisoft 공식 안내 ↗", share: "내 체크 기록은 포함되지 않아요." },
  en: { browse: "Browse rewards ↓", official: "Official Ubisoft announcement ↗", share: "Your personal checklist is not included." },
};

type EventHeaderProps = {
  language: Division2Language;
  path: string;
  titleId: string;
  title: string;
  subtitle: string;
  intro: string;
  announcement: string;
  startsOn: string;
  endsOn: string;
  dateNote: string;
  scheduleClassName: string;
  children: ReactNode;
};

export function EventHeader({
  language, path, titleId, title, subtitle, intro, announcement,
  startsOn, endsOn, dateNote, scheduleClassName, children,
}: EventHeaderProps) {
  const text = copy[language];
  return (
    <header className={styles.hero}>
      <div>
        <p className={styles.eyebrow} lang="en">THE DIVISION 2 · EVENT REWARDS</p>
        <EventPeriod language={language} startsOn={startsOn} endsOn={endsOn} />
        <h1 id={titleId}>{title}<span>{subtitle}</span></h1>
        <p className={styles.heroCopy}>{intro}</p>
        <div className={styles.heroLinks}>
          <a href="#reward-results">{text.browse}</a>
          <a href={announcement} target="_blank" rel="noopener noreferrer">{text.official}</a>
        </div>
        <SharePageButton url={new URL(path, siteUrl).href} language={language} description={text.share} />
      </div>
      <div className={`${styles.schedule} ${scheduleClassName}`}>
        <p className={styles.scheduleTitle} lang="en">EVENT SCHEDULE</p>
        <dl>{children}</dl>
        <p className={styles.dateNote}>{dateNote}</p>
      </div>
    </header>
  );
}
