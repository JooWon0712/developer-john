"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Division2Language } from "../event-guides";
import { checklistCopy } from "../central-park/copy";
import { getRewardCopy } from "../red-moon/copy";
import common from "../red-moon/red-moon.module.css";
import styles from "./polar-light.module.css";
import { categories, type Item } from "./rewards";
import { sources } from "./sources";
import {
  apparelTotal, categoryProgress, eventId, filterGroups, maxBackupBytes, parseBackup,
  serializeBackup, storageKey, summarizeProgress, type Progress,
} from "./progress";

const copy = {
  ko: {
    rewardNote: "극광 무료 보상만 집계", apparelNote: "42종 중 수집한 수량", ownedNote: "기존에 보유한 장비 포함",
    note: "극광 무료 보상 38개만 수령 수에 포함돼요. 현상수배 완료와 기존 장비 보유는 따로 기록하세요.",
    countError: "0부터 42까지의 정수를 입력하세요.",
    importError: "극광 체크리스트에서 저장한 64KB 이하의 JSON 백업을 선택하세요.",
    confirm: (p: Progress) => `현재 기록을 백업의 체크 ${p.checked.length}개와 의류 ${p.apparel}종으로 교체할까요?`,
    source: { steam: "Steam 공식 공지", campaign: "트위치 캠페인", weapons: "무기 외형 · SHD Intel" },
    claim: "보상 수령", task: "완료 확인", gear: "장비 보유", recap: "이벤트 방송 정리",
  },
  en: {
    rewardNote: "Free Polar Light rewards only", apparelNote: "Items collected out of 42", ownedNote: "Includes previously owned gear",
    note: "Only the 38 free Polar Light rewards count toward claims. Track bounties and previously owned gear separately.",
    countError: "Enter a whole number from 0 to 42.",
    importError: "Select a Polar Light JSON backup no larger than 64 KB.",
    confirm: (p: Progress) => `Replace your progress with ${p.checked.length} checked items and ${p.apparel} apparel items from this backup?`,
    source: { steam: "Steam announcement", campaign: "Twitch campaign", weapons: "Weapon render · SHD Intel" },
    claim: "Reward claimed", task: "Completed", gear: "Gear owned", recap: "Event stream recap",
  },
};

type StorageMode = "loading" | "ready" | "unavailable" | "corrupt";
const empty: Progress = { checked: [], apparel: 0 };

function useProgress() {
  const [progress, setProgress] = useState(empty);
  const [mode, setMode] = useState<StorageMode>("loading");

  useEffect(() => {
    function read() {
      let raw: string | null;
      try {
        raw = window.localStorage.getItem(storageKey);
      } catch {
        setMode("unavailable");
        return;
      }
      try {
        setProgress(raw === null ? empty : parseBackup(raw));
        setMode("ready");
      } catch {
        setMode("corrupt");
      }
    }
    read();
    function sync(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) read();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function save(next: Progress, replace = false) {
    setProgress(next);
    if (mode === "corrupt" && !replace) return;
    try {
      window.localStorage.setItem(storageKey, serializeBackup(next));
      setMode("ready");
    } catch {
      setMode("unavailable");
    }
  }
  return { progress, mode, save };
}

function ApparelCount({ count, language, disabled, onChange }: {
  count: number; language: Division2Language; disabled: boolean; onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && draft !== "" && (!Number.isInteger(Number(draft)) || Number(draft) < 0 || Number(draft) > apparelTotal);
  return (
    <div className={common.apparel}>
      <label htmlFor="apparel-count">{getRewardCopy(language).apparelLabel}</label>
      <div>
        <input id="apparel-count" type="number" min={0} max={apparelTotal} step={1} inputMode="numeric"
          value={draft ?? count} disabled={disabled} aria-invalid={invalid} aria-describedby={invalid ? "apparel-error" : undefined}
          onChange={event => {
            const { value, valueAsNumber, validity } = event.currentTarget;
            setDraft(value);
            if (value && validity.valid) onChange(valueAsNumber);
          }}
          onBlur={() => setDraft(null)}
          onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}
        />
        <span> / {apparelTotal}</span>
      </div>
      {invalid && <p id="apparel-error" role="alert">{copy[language].countError}</p>}
    </div>
  );
}

function RewardImage({ item, language }: { item: Item; language: Division2Language }) {
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  if (!item.picture || failed) return null;
  const { file, source } = item.picture;
  const src = `/games/the-division-2/${eventId}/assets/${file}`;
  const title = item.name[language];
  const text = getRewardCopy(language);
  return (
    <>
      <button type="button" className={common.imageButton} aria-label={text.imageLabel(title)} aria-haspopup="dialog"
        onClick={() => { setExpanded(true); dialog.current?.showModal(); }}>
        <Image src={src} alt="" width={54} height={54} unoptimized className={common.thumbnail} onError={() => setFailed(true)} />
        <span aria-hidden="true">{text.enlarge}</span>
      </button>
      <dialog className={`${common.dialog} ${styles.dialog}`} ref={dialog} aria-label={title}
        onClose={() => setExpanded(false)} onClick={event => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.currentTarget.close();
        }}>
        <div className={common.dialogHeading}>
          <h2>{title}</h2>
          <button type="button" className={common.utilityButton} onClick={() => dialog.current?.close()}>{text.close}</button>
        </div>
        {expanded && <Image src={src} alt={title} width={960} height={540} unoptimized loading="eager" data-source={source} />}
        <a href={sources[source]} target="_blank" rel="noopener noreferrer">{copy[language].source[source]} ↗</a>
      </dialog>
    </>
  );
}

export function PolarLightChecklist({ language }: { language: Division2Language }) {
  const text = copy[language];
  const labels = getRewardCopy(language);
  const backup = checklistCopy[language];
  const { progress, mode, save } = useProgress();
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [importing, setImporting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const loading = mode === "loading";
  const busy = loading || importing;
  const checked = new Set(progress.checked);
  const summary = summarizeProgress(progress);
  const metrics = {
    reward: { ...labels.stats.reward, note: text.rewardNote },
    bounty: labels.stats.bounty,
    apparel: { ...labels.stats.apparel, note: text.apparelNote },
    owned: { ...labels.stats.owned, note: text.ownedNote },
  };
  const groups = filterGroups(category, status, query, checked);
  const visibleCount = groups.reduce((total, group) => total + group.visible.length, 0);
  const visibleGroupIds = groups.map(group => group.id).join(",");

  function setExpanded(open: boolean) {
    results.current?.querySelectorAll("details").forEach(group => { group.open = open; });
  }
  useEffect(() => {
    if (category !== "all" || status !== "all" || query.trim()) setExpanded(true);
  }, [category, status, query, visibleGroupIds]);

  function clearFilters() {
    setCategory("all");
    setStatus("all");
    setQuery("");
  }

  function toggle(id: string, selected: boolean) {
    const ids = new Set(progress.checked);
    if (selected) ids.add(id);
    else ids.delete(id);
    save({ ...progress, checked: [...ids] });
    setNotice("");
  }

  function exportBackup() {
    const url = URL.createObjectURL(new Blob([serializeBackup(progress)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = eventId + "-checklist-backup.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(backup.exportDone);
  }

  async function importBackup(file: File) {
    setImporting(true);
    try {
      if (file.size > maxBackupBytes) throw new Error("Backup too large");
      const next = parseBackup(await file.text());
      if (!window.confirm(text.confirm(next))) return;
      save(next, true);
      clearFilters();
      setNotice(backup.importDone(next.checked.length));
    } catch {
      setNotice(text.importError);
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <section className={common.stats} aria-label={labels.statsLabel}>
        {(Object.keys(metrics) as (keyof typeof metrics)[]).map(key => {
          const { current, total } = summary[key];
          return (
            <div className={common.stat} key={key}>
              <span>{metrics[key].title}</span>
              <strong>{loading ? "—" : current}<small> / {total}</small></strong>
              <progress aria-label={labels.progressLabel(metrics[key].title)} max={total} value={current} />
              <p>{metrics[key].note}</p>
            </div>
          );
        })}
      </section>
      <div className={common.workspace}>
        <aside className={common.sidebar}>
          <p className={common.navTitle}>{labels.browseRewards}</p>
          <nav className={common.categories} aria-label={labels.categoriesLabel}>
            {Object.entries(categories).map(([key, name]) => {
              const count = categoryProgress(key, checked);
              return (
                <button type="button" key={key} aria-pressed={category === key} aria-controls="reward-results" onClick={() => setCategory(key)}>
                  <span>{name[language]}</span><small>{loading ? "—" : count.current}/{count.total}</small>
                </button>
              );
            })}
          </nav>
          <p className={common.sidebarNote}>{text.note}</p>
        </aside>
        <div className={common.resultsArea}>
          <div className={common.toolbar}>
            <label><span>{labels.searchLabel}</span>
              <input type="search" value={query} placeholder={labels.searchPlaceholder} onChange={event => setQuery(event.target.value)} />
            </label>
            <label><span>{labels.filterLabel}</span>
              <select value={status} disabled={loading} onChange={event => setStatus(event.target.value)}>
                <option value="all">{labels.filterAll}</option>
                <option value="unchecked">{labels.filterUnchecked}</option>
                <option value="checked">{labels.filterChecked}</option>
              </select>
            </label>
          </div>
          <div className={common.saveLine}>
            <span aria-live="polite">{labels.visibleCount(visibleCount)}</span>
            <span role="status">{mode === "ready" || loading ? backup[mode] : labels.savingStopped}</span>
          </div>
          {(mode === "corrupt" || mode === "unavailable") && <p className={common.warning} role="alert">{backup[mode]}</p>}
          <noscript><p className={common.warning}>{labels.noScript}</p></noscript>
          <div className={common.accordionTools}>
            <p id="reward-accordion-help">{labels.accordionHelp}</p>
            <div>
              <button type="button" className={common.utilityButton} disabled={!groups.length} aria-controls="reward-results" onClick={() => setExpanded(true)}>{labels.expandAll}</button>
              <button type="button" className={common.utilityButton} disabled={!groups.length} aria-controls="reward-results" onClick={() => setExpanded(false)}>{labels.collapseAll}</button>
            </div>
          </div>
          <div id="reward-results" className={common.groupList} ref={results} aria-describedby="reward-accordion-help">
            {groups.map(group => {
              const done = group.items.filter(item => checked.has(item.id)).length;
              return (
                <details className={common.rewardGroup} id={group.id} key={group.id} suppressHydrationWarning>
                  <summary className={common.groupHeading}>
                    <h2><span className={common.groupTitle}>{group.title[language]}</span>
                      <span className={common.groupCount}>{labels.groupCount(loading ? "—" : done, group.items.length)}</span>
                      <span className={common.groupCaret} aria-hidden="true">⌄</span>
                    </h2>
                  </summary>
                  <div className={common.groupContent}>
                    <p className={common.groupDescription}>{group.intro[language]}</p>
                    {group.id === "drops" && <a className={common.groupLink} href={sources.inventory} target="_blank" rel="noopener noreferrer">{backup.inventory} ↗</a>}
                    {group.id === "bosses" && <a className={common.groupLink} href={sources.stream} target="_blank" rel="noopener noreferrer">{text.recap} ↗</a>}
                    {group.id === "apparel" && <ApparelCount language={language} disabled={busy} count={progress.apparel}
                      onChange={apparel => { save({ ...progress, apparel }); setNotice(""); }} />}
                    <div className={common.cards}>
                      {group.visible.map(item => {
                        const kind = item.kind ?? group.kind;
                        const selected = checked.has(item.id);
                        const task = kind === "task" || kind === "bounty";
                        const action = kind === "owned" ? text.gear : task ? text.task : text.claim;
                        const doneLabel = kind === "owned" ? labels.owned : task ? labels.completed : labels.received;
                        const name = item.name[language];
                        const inputId = "check-" + item.id;
                        return (
                          <article key={item.id} className={common.card}>
                            <h3><label htmlFor={inputId}>{name}</label></h3>
                            {language === "ko" && name !== item.name.en && <span className={styles.english} lang="en">{item.name.en}</span>}
                            <span className={common.itemTag}>{item.tag[language]}</span>
                            <p className={common.detail}>{item.detail[language]}</p>
                            <div className={`${common.checkBlock} ${item.picture ? common.withImage : ""}`}>
                              <label className={`${common.check} ${selected ? common.checked : ""}`}>
                                <input id={inputId} type="checkbox" disabled={busy} checked={selected}
                                  aria-label={labels.checkLabel(group.title[language], name, action)} onChange={event => toggle(item.id, event.target.checked)} />
                                <span>{action}<small aria-hidden="true">{selected ? doneLabel : labels.unchecked}</small></span>
                              </label>
                              {item.picture && <RewardImage item={item} language={language} />}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                </details>
              );
            })}
            {!groups.length && <div className={common.empty}>
              <h2>{labels.emptyTitle}</h2><p>{labels.emptyHelp}</p>
              <button type="button" className={common.utilityButton} onClick={clearFilters}>{labels.showAll}</button>
            </div>}
          </div>
        </div>
      </div>
      <div className={common.recordActions}>
        <div><strong>{backup.manage}</strong><p>{backup.backupInfo}</p></div>
        <button type="button" className={common.utilityButton} onClick={exportBackup} disabled={busy}>{backup.export}</button>
        <button type="button" className={common.utilityButton} onClick={() => fileInput.current?.click()} disabled={busy}>{importing ? backup.importing : backup.import}</button>
        <input type="file" accept="application/json,.json" ref={fileInput} hidden aria-label={backup.import}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void importBackup(file);
          }} />
        <button type="button" className={common.utilityButton} disabled={busy} onClick={() => {
          if (!window.confirm(labels.resetConfirm)) return;
          save(empty, true);
          clearFilters();
          setNotice(labels.resetNotice);
        }}>{labels.resetButton}</button>
      </div>
      <p className={common.actionNotice} role="status">{notice}</p>
    </>
  );
}
