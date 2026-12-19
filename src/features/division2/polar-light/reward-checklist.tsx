"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Division2Language } from "../event-guides";
import { checklistCopy } from "../central-park/copy";
import { getRewardCopy } from "../red-moon/copy";
import common from "../red-moon/red-moon.module.css";
import styles from "./polar-light.module.css";
import { apparelCompletion, apparelSections, bossSections, bountySections, categories, donationSections, loginDropSections, whiteTuskLootNames, type Item } from "./rewards";
import { sources } from "./sources";
import {
  apparelTotal, categoryProgress, directlyChecked, eventId, filterGroups, identifiedApparel, isChecked, linkedToClaim, maxBackupBytes, parseBackup,
  serializeBackup, storageKey, summarizeProgress, updateCheck, type Progress,
} from "./progress";

const copy = {
  ko: {
    rewardNote: "무료 보상 · 미확인 항목 포함", apparelNote: "의류 42종 체크하기 ↓", ownedNote: "수령 장비 자동 반영 · 기존 보유 포함",
    linked: "보상 수령으로 자동 체크", linkedAndOwned: "수령 연동 · 직접 체크 유지",
    note: (total: number) => `무료 보상 목록 ${total}개에는 획득 사례가 확인되지 않은 스킨도 있어요. 드리파 휘장은 두 곳에서 같은 휘장이 나오는지 확인 중이라 따로 세요. 현상수배 완료와 기존 장비 보유는 별도로 기록해요.`,
    patchArt: "인게임 화면을 참고해 보정한 휘장 이미지",
    collected: "수집", identified: "항목별 체크", adjust: "수량 조정", cancel: "취소", apply: "저장",
    pending: (count: number) => `개수만 기록한 의류가 ${count}종 남았어요. 이 수량만큼은 아래에서 체크해도 수집 합계가 늘지 않아요.`,
    countHelp: (count: number) => `체크한 ${count}종을 포함한 전체 수량을 입력하세요. 최대 42종까지 기록할 수 있어요.`,
    importError: "극광 체크리스트에서 저장한 64KB 이하의 JSON 백업을 선택하세요.",
    confirm: (p: Progress, count: number) => `백업으로 현재 기록을 교체할까요? 전체 체크 ${count}개, 의류 수집 ${p.apparel}종입니다.`,
    source: { steam: "Steam 공식 공지", campaign: "트위치 캠페인", weapons: "무기 외형 · SHD Intel", skins: "아이템 외형 · SHD Intel", expedition: "디비전 공식 행사 안내", capture: "사용자 제공 인게임 캡처", coldbloodedPatch: "냉혈한 휘장 원본 화면 · Reddit", schematicIcons: "설계도 분류 아이콘 · 인벤토리 원본 보기" },
    hunterSource: "헌터 보상 공략", hunterArt: "헌터 공식 이미지", viewModel: "3D로 보기 · SHD Intel",
    schematicSource: "설계도 이름과 획득처",
    schematicWarning: "일부 핵심 속성 설계도를 사용할 때 보조 속성이 바뀌었다는 제보가 있어요. 적용 전에 어떤 속성이 교체되는지 확인하세요.",
    issueSource: "설계도 오류 제보", droneSource: "보물 상자 획득 후기", skinSource: "유탄발사기 스킨 착용 화면",
    bowSource: "화이트 터스크 활 스킨 획득 제보",
    polarizerGuide: "냉각 장치 20곳 위치와 블리자드 획득 사례",
    trophy: "백팩 장식", cacheReport: "같은 상자를 여러 번 연 사례",
    claim: "보상 수령", task: "완료 확인", gear: "장비 보유", recap: "이벤트 방송 정리",
  },
  en: {
    rewardNote: "Free rewards · Includes unconfirmed items", apparelNote: "Track all 42 items ↓", ownedNote: "Claimed and previously owned gear",
    linked: "Auto-checked from reward", linkedAndOwned: "Claimed and marked manually",
    note: (total: number) => `The ${total} free reward entries include unconfirmed skins and two Drífa patches that may be the same item. Bounty completions and previously owned gear are tracked separately.`,
    patchArt: "Patch artwork retouched from an in-game screenshot",
    collected: "Collected", identified: "Checked by name", adjust: "Edit total", cancel: "Cancel", apply: "Save",
    pending: (count: number) => `Items recorded by count only: ${count}. Check these items by name before the total increases.`,
    countHelp: (count: number) => `Enter your total including the ${count} checked items, up to 42.`,
    importError: "Select a Polar Light JSON backup no larger than 64 KB.",
    confirm: (p: Progress, count: number) => `Replace your progress with this backup? It contains ${count} checks overall and an apparel total of ${p.apparel}.`,
    source: { steam: "Steam announcement", campaign: "Twitch campaign", weapons: "Weapon render · SHD Intel", skins: "Item render · SHD Intel", expedition: "Official Survive Fest artwork", capture: "Player-provided in-game screenshot", coldbloodedPatch: "Coldblooded patch screenshot · Reddit", schematicIcons: "Schematic category icons · View inventory reference" },
    hunterSource: "Hunter reward guide", hunterArt: "Official Hunter artwork", viewModel: "View in 3D · SHD Intel",
    schematicSource: "Schematic names and sources",
    schematicWarning: "Players have reported that some core schematics replaced a minor attribute. Check which attribute will change before applying one.",
    issueSource: "Schematic issue reports", droneSource: "Treasury Cache drop report", skinSource: "Grenade launcher skin in game",
    bowSource: "White Tusk bow skin report",
    polarizerGuide: "All 20 Polarizer locations and a reported Blizzard drop",
    trophy: "Backpack Trophy", cacheReport: "Player report on reopening a cache",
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

function ApparelCount({ count, identified, language, disabled, onChange }: {
  count: number; identified: number; language: Division2Language; disabled: boolean; onChange: (value: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const text = copy[language];
  return (
    <div className={styles.collectionSummary}>
      <div className={styles.countLine}>
        <span>{text.collected} <strong>{count} / {apparelTotal}</strong></span>
        <span>{text.identified} <strong>{identified}</strong></span>
        <button type="button" className={common.utilityButton} aria-expanded={editing} disabled={disabled}
          onClick={() => setEditing(!editing)}>{editing ? text.cancel : text.adjust}</button>
      </div>
      {count > identified && <p role="status">{text.pending(count - identified)}</p>}
      {editing && (
        <form className={common.apparel} onSubmit={event => {
          event.preventDefault();
          const value = Number(new FormData(event.currentTarget).get("count"));
          if (Number.isInteger(value) && value >= identified && value <= apparelTotal) {
            onChange(value);
            setEditing(false);
          }
        }}>
          <label htmlFor="apparel-count">{text.countHelp(identified)}</label>
          <input id="apparel-count" type="number" name="count" min={identified} max={apparelTotal} required
            inputMode="numeric" defaultValue={count} disabled={disabled} />
          <button type="submit" className={common.utilityButton} disabled={disabled}>{text.apply}</button>
        </form>
      )}
    </div>
  );
}

function RewardImage({ item, language }: { item: Item; language: Division2Language }) {
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  if (!item.picture || failed) return null;
  const { file, source, path, swatch, cutout } = item.picture;
  const src = `/games/the-division-2/${eventId}/assets/${file}`;
  const sourceUrl = source === "capture" ? null : path ? `${sources[source]}/${path}` : sources[source];
  const modelUrl = source === "skins" && path?.startsWith("masks/") ? sources.skinViewer + path : null;
  const wide = item.id.startsWith("owned-") || path?.startsWith("signature-weapon-skins/");
  const credit = copy[language].source[source];
  const patchArt = file.endsWith("-patch.webp") ? copy[language].patchArt : null;
  const title = item.name[language];
  const text = getRewardCopy(language);
  const dye = swatch && (
    <span className={styles.swatch}>
      <Image src={src} alt={title} width={swatch.width} height={swatch.height} unoptimized data-source={source} onError={() => setFailed(true)}
        style={{
          width: `${100 * swatch.width / swatch.size}%`, height: "auto",
          left: `${-100 * swatch.left / swatch.size}%`, top: `${-100 * swatch.top / swatch.size}%`,
        }} />
    </span>
  );
  return (
    <>
      <button type="button" className={wide ? styles.skinPreview : common.imageButton} aria-label={text.imageLabel(title)} aria-haspopup="dialog"
        onClick={() => { setExpanded(true); dialog.current?.showModal(); }}>
        {source === "expedition" ? <span className={styles.patch} style={{ backgroundImage: `url(${src})` }} /> : dye ??
          <Image src={src} alt="" width={wide ? 360 : 54} height={wide ? 128 : 54} unoptimized className={common.thumbnail} data-source={source} data-cutout={cutout || undefined} onError={() => setFailed(true)} />}
        <span aria-hidden="true">{text.enlarge}</span>
      </button>
      <dialog className={`${common.dialog} ${styles.dialog}`} ref={dialog} aria-label={title} data-mask-model={modelUrl ? "" : undefined}
        onClose={() => setExpanded(false)} onClick={event => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) event.currentTarget.close();
        }}>
        <div className={common.dialogHeading}>
          <h2>{title}</h2>
          <button type="button" className={common.utilityButton} onClick={() => dialog.current?.close()}>{text.close}</button>
        </div>
        {expanded && (source === "expedition" ?
          <div className={styles.patch} role="img" aria-label={title} style={{ backgroundImage: `url(${src})` }} /> : dye ??
          <Image src={src} alt={title} width={960} height={540} unoptimized loading="eager" data-source={source} data-cutout={cutout || undefined} />)}
        {modelUrl && <a href={modelUrl} target="_blank" rel="noopener noreferrer">{copy[language].viewModel} ↗</a>}
        {(patchArt || !sourceUrl) && <p>{patchArt ?? credit}</p>}
        {sourceUrl && <a href={sourceUrl} target="_blank" rel="noopener noreferrer">{credit} ↗</a>}
        {item.id === "hunter-mask" && <a href={`/games/the-division-2/${eventId}/assets/hunter.jpg`}
          target="_blank" rel="noopener noreferrer">{copy[language].hunterArt} ↗</a>}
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
  const visibleCount = new Set(groups.flatMap(group => group.visible.map(item => item.sharedWith ?? item.id))).size;
  const visibleGroupIds = groups.map(group => group.id).join(",");

  function setExpanded(open: boolean, includeSections = true) {
    const selector = includeSections ? "details" : ":scope > details";
    results.current?.querySelectorAll<HTMLDetailsElement>(selector).forEach(group => { group.open = open; });
  }
  useEffect(() => {
    if (status !== "all" || query.trim()) setExpanded(true);
    else if (category !== "all") setExpanded(true, false);
  }, [category, status, query, visibleGroupIds]);

  function openGroup(id: string, target?: string) {
    const group = results.current?.querySelector<HTMLDetailsElement>(`#${id}`);
    if (!group) return;
    group.open = true;
    const section = target ? group.querySelector<HTMLDetailsElement>(`#${target}`) : null;
    if (section) {
      section.open = true;
      const parent = section.parentElement?.closest("details");
      if (parent) parent.open = true;
    }
    (section ?? group).scrollIntoView();
  }

  useEffect(() => {
    let frame: number | undefined;
    function showLinkedGroup() {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      const anchor = window.location?.hash.slice(1);
      if (!anchor) return;
      const linkedSection = [
        { id: "projects", category: "projects", sections: [] },
        { id: "login-drops", category: "login-drops", sections: loginDropSections },
        { id: "bosses", category: "boss", sections: bossSections },
        { id: "apparel", category: "apparel", sections: apparelSections },
        { id: "bounty", category: "bounty", sections: bountySections },
        { id: "donation", category: "donation", sections: donationSections },
        { id: "gear-cache", category: "gear", sections: [] },
        { id: "owned", category: "gear", sections: [] },
        { id: "paid", category: "extras", sections: [] },
      ].find(({ id, sections }) => id === anchor || sections.some(section =>
        section.id === anchor || (section.id === "white-tusk" && section.items.some(item => item.id === anchor))));
      const group = linkedSection ?? (anchor === "schematics" ? { id: "bosses", category: "boss" }
        : anchor === "apparel-completion" ? { id: "apparel", category: "apparel" }
        : anchor === "treasury-cosmetics" ? { id: "bounty", category: "bounty" } : null);
      if (!group) return;
      setCategory(group.category);
      setStatus("all");
      setQuery("");
      frame = window.requestAnimationFrame(() => {
        openGroup(group.id, group.id === anchor ? undefined : anchor);
        if (anchor === "schematics") setExpanded(true);
      });
    }
    showLinkedGroup();
    window.addEventListener("hashchange", showLinkedGroup);
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", showLinkedGroup);
    };
  }, []);

  function renderSummary(title: string, done: number, total: number, Heading: "h2" | "h3" | "h4") {
    return (
      <summary className={common.groupHeading}>
        <Heading>
          <span className={common.groupTitle}>{title}</span>
          <span className={common.groupCount}>{labels.groupCount(loading ? "—" : done, total)}</span>
          <span className={common.groupCaret} aria-hidden="true">⌄</span>
        </Heading>
      </summary>
    );
  }

  function renderItemInfo(item: Item) {
    return (
      <>
        {language === "ko" && item.name.ko !== item.name.en && (
          <span className={styles.english} lang="en">
            {whiteTuskLootNames.has(item.id) && <span lang="ko">획득명 · </span>}
            {item.shortName?.en ?? item.name.en}
          </span>
        )}
        <span className={common.itemTag}>{item.tag[language]}</span>
        <p className={common.detail}>{item.detail[language]}</p>
        {item.id === "hunter-mask" && <a className={common.groupLink} href={sources.hunter}
          target="_blank" rel="noopener noreferrer">{text.hunterSource} ↗</a>}
        {item.id === "unleashed-drone" && <a className={common.groupLink} href={sources.drone}
          target="_blank" rel="noopener noreferrer">{text.droneSource} ↗</a>}
        {item.id === "blizzard" && <a className={common.groupLink} href={sources.bountyGuide}
          target="_blank" rel="noopener noreferrer">{text.polarizerGuide} ↗</a>}
        {item.id === "white-tusk-survivalist" && <a className={common.groupLink} href={sources.whiteTuskBow}
          target="_blank" rel="noopener noreferrer">{text.bowSource} ↗</a>}
        {item.id === "white-tusk-demolitionist" && <a className={common.groupLink} href={sources.whiteTusk}
          target="_blank" rel="noopener noreferrer">{text.skinSource} ↗</a>}
      </>
    );
  }

  function renderCheck(group: (typeof groups)[number], item: Item, title: string) {
    const kind = item.kind ?? group.kind;
    const selected = isChecked(checked, item.id);
    const linked = linkedToClaim(checked, item.id);
    const task = kind === "task" || kind === "bounty";
    const action = kind === "owned" ? text.gear : task ? text.task : text.claim;
    const doneLabel = linked ? (directlyChecked(checked, item.id) ? text.linkedAndOwned : text.linked)
      : kind === "owned" ? labels.owned : task ? labels.completed : labels.received;
    const inputId = "check-" + item.id;
    return (
      <label className={`${common.check} ${selected ? common.checked : ""} ${linked ? styles.linked : ""}`}>
        <input id={inputId} type="checkbox" disabled={busy || linked} checked={selected}
          aria-describedby={linked ? inputId + "-status" : undefined}
          aria-label={labels.checkLabel(title, item.name[language], action)} onChange={event => toggle(item.id, event.target.checked)} />
        <span>{action}<small id={inputId + "-status"} aria-hidden={!linked}>{selected ? doneLabel : labels.unchecked}</small></span>
      </label>
    );
  }

  function renderSingleReward(group: (typeof groups)[number], item: Item) {
    const completion = item.id === apparelCompletion.id;
    const id = completion ? "apparel-completion" : item.id;
    return (
      <details key={id} id={id} className={`${common.rewardGroup} ${styles.subgroup}`} suppressHydrationWarning>
        {renderSummary(completion ? text.trophy : item.name[language], isChecked(checked, item.id) ? 1 : 0, 1, completion ? "h3" : "h4")}
        <div className={styles.singleReward}>
          <div>
            {completion && <h4 className={styles.trophyName}>{item.shortName?.[language] ?? item.name[language]}</h4>}
            {renderItemInfo(item)}
            {renderCheck(group, item, completion ? text.trophy : group.title[language])}
          </div>
          <RewardImage item={item} language={language} />
        </div>
      </details>
    );
  }

  function renderCards(group: (typeof groups)[number], items = group.visible, sectionTitle?: string) {
    const title = sectionTitle ?? group.title[language];
    const nested = sectionTitle !== undefined;
    const owned = group.kind === "owned";
    const Heading = nested ? "h4" : "h3";
    return (
      <div className={nested ? `${common.cards} ${styles.bossCards}` : common.cards}>
        {items.map(item => (
          <article key={item.id} className={owned ? `${common.card} ${styles.ownedCard}` : common.card}>
            <Heading><label htmlFor={`check-${item.id}`}>{item.name[language]}</label></Heading>
            {renderItemInfo(item)}
            {owned && <RewardImage item={item} language={language} />}
            <div className={`${common.checkBlock} ${item.picture && !owned ? common.withImage : ""}`}>
              {renderCheck(group, item, title)}
              {!owned && item.picture && <RewardImage item={item} language={language} />}
            </div>
          </article>
        ))}
      </div>
    );
  }

  function renderPieces(items: Item[], showType = false) {
    return (
      <div className={styles.pieces}>
        {items.map(item => {
          const selected = checked.has(item.id);
          const name = item.shortName ?? item.name;
          return (
            <div key={item.id} className={styles.piece}>
              <label className={common.check}>
                <input type="checkbox" id={`check-${item.id}`} checked={selected} disabled={busy}
                  aria-label={item.shortName ? item.name[language] : undefined}
                  onChange={event => toggle(item.id, event.currentTarget.checked)} />
                <span>{name[language]}
                  {language === "ko" && <small lang="en">{name.en}</small>}
                  {showType && <small>{item.tag[language]}</small>}
                </span>
              </label>
              {item.picture && <RewardImage item={item} language={language} />}
            </div>
          );
        })}
      </div>
    );
  }

  function renderSections(group: (typeof groups)[number], sections: typeof apparelSections) {
    const visible = new Set(group.visible.map(item => item.id));
    return sections.map(section => {
      const matches = section.items.filter(item => visible.has(item.id));
      if (!matches.length) return null;
      const done = section.items.filter(item => isChecked(checked, item.id)).length;
      const title = section.title[language];
      return (
        <details key={section.id} id={section.id} className={`${common.rewardGroup} ${styles.subgroup}`} suppressHydrationWarning>
          {renderSummary(title, done, section.items.length, "h3")}
          {group.id === "apparel" ? renderPieces(matches) : (
            <div className={styles.bossContent}>
              {section.intro && <p className={common.groupDescription}>{section.intro[language]}</p>}
              {section.id === "drops" && <a className={common.groupLink} href={sources.inventory}
                target="_blank" rel="noopener noreferrer">{backup.inventory} ↗</a>}
              {section.id === "treasury" && <a className={common.groupLink} href={sources.cacheReport}
                target="_blank" rel="noopener noreferrer">{text.cacheReport} ↗</a>}
              {section.id === "santa" ? renderPieces(matches, true)
                : section.id === "white-tusk" ? matches.map(item => renderSingleReward(group, item))
                : renderCards(group, matches, title)}
            </div>
          )}
        </details>
      );
    });
  }

  function renderApparel(group: (typeof groups)[number]) {
    const completion = group.visible.find(item => item.id === apparelCompletion.id);
    const hasPieces = group.visible.some(item => item.id !== apparelCompletion.id);
    return (
      <>
        {hasPieces && <ApparelCount language={language} disabled={busy} count={progress.apparel} identified={identifiedApparel(checked)}
          onChange={apparel => { save({ ...progress, apparel }); setNotice(""); }} />}
        {completion && renderSingleReward(group, completion)}
        {hasPieces && renderSections(group, apparelSections)}
      </>
    );
  }

  function renderBosses(group: (typeof groups)[number]) {
    const drifa = bossSections.find(boss => boss.id === "drifa");
    return (
      <>
        {renderSections(group, bossSections)}
        <div className={styles.bossNotes}>
          <p>{group.intro[language]}</p>
          <p className={styles.schematicNote}>{text.schematicWarning}</p>
          <a className={common.groupLink} href={sources.schematics} target="_blank" rel="noopener noreferrer">{text.schematicSource} ↗</a>
          <a className={common.groupLink} href={sources.schematicIssue} target="_blank" rel="noopener noreferrer">{text.issueSource} ↗</a>
          {drifa?.items.some(item => group.visible.includes(item)) && <a className={common.groupLink} href={sources.stream} target="_blank" rel="noopener noreferrer">{text.recap} ↗</a>}
        </div>
      </>
    );
  }

  function clearFilters() {
    setCategory("all");
    setStatus("all");
    setQuery("");
  }

  function toggle(id: string, selected: boolean) {
    save(updateCheck(progress, id, selected));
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
      const count = categoryProgress("all", new Set(next.checked)).current;
      if (!window.confirm(text.confirm(next, count))) return;
      save(next, true);
      clearFilters();
      setNotice(backup.importDone(count));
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
              <p>{key === "apparel" ?
                <a className={styles.collectionLink} href="#apparel" onClick={() => {
                  clearFilters();
                  window.requestAnimationFrame(() => openGroup("apparel"));
                }}>{metrics[key].note}</a> : metrics[key].note}</p>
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
          <p className={common.sidebarNote}>{text.note(summary.reward.total)}</p>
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
              const done = group.items.filter(item => isChecked(checked, item.id)).length;
              return (
                <details className={common.rewardGroup} id={group.id} key={group.id} suppressHydrationWarning>
                  {renderSummary(group.title[language], done, group.items.length, "h2")}
                  <div className={common.groupContent}>
                    {group.id !== "bosses" && <p className={common.groupDescription}>{group.intro[language]}</p>}
                    {group.id === "apparel" ? renderApparel(group)
                      : group.id === "login-drops" ? renderSections(group, loginDropSections)
                      : group.id === "bosses" ? renderBosses(group)
                      : group.id === "bounty" ? renderSections(group, bountySections)
                      : group.id === "donation" ? renderSections(group, donationSections)
                      : renderCards(group)}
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
