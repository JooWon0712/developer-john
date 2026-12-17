"use client";

import { useEffect, useState } from "react";
import type { Division2Language } from "./event-guides";
import { periodStatus } from "./red-moon/availability";
import styles from "./red-moon/red-moon.module.css";

type EventPeriodProps = {
  language: Division2Language;
  startsOn: string;
  endsOn: string;
  prefix?: string;
};

export function EventPeriod({ language, startsOn, endsOn, prefix }: EventPeriodProps) {
  const [today, setToday] = useState("");
  useEffect(() => {
    const date = new Intl.DateTimeFormat("en", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
    function update() {
      const parts = date.formatToParts(new Date());
      const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value;
      setToday(`${part("year")}-${part("month")}-${part("day")}`);
    }
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const status = periodStatus(today, startsOn, endsOn, language);
  return <span className={`${styles.periodBadge} ${styles[status.tone]}`}>{prefix}{status.label}</span>;
}
