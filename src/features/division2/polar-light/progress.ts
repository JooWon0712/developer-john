import { apparelSections, bossSections, gearClaims, groups } from "./rewards";

// Keep the original standalone checklist's storage and JSON format.
export const eventId = "polar-light-2026";
export const storageKey = "division2-polar-light-2026-local-v1";
export const maxBackupBytes = 64 * 1024;
const apparelIds = new Set(apparelSections.flatMap(section => section.items.map(item => item.id)));
export const apparelTotal = apparelIds.size;
export type Progress = { checked: string[]; apparel: number };

const records = groups.flatMap(group => group.items.map(item => ({
  id: item.id, kind: item.kind ?? group.kind, category: group.category,
})));
const validIds = new Set(records.map(record => record.id));
const bossNames = new Map(bossSections.flatMap(boss => {
  const names = [boss.title.ko, boss.title.en, boss.alias].join(" ");
  return boss.items.map(item => [item.id, names] as const);
}));

// Only direct checks are stored. Derive ownership so removing a claim preserves prior gear.
export function linkedToClaim(checked: Set<string>, id: string) {
  const claim = gearClaims.get(id);
  return claim !== undefined && checked.has(claim);
}

export function isChecked(checked: Set<string>, id: string) {
  return checked.has(id) || linkedToClaim(checked, id);
}

export function identifiedApparel(checked: Set<string>) {
  return [...checked].filter(id => apparelIds.has(id)).length;
}

// Old saves only specify a total. Assign those slots first without guessing the items.
export function updateCheck(progress: Progress, id: string, selected: boolean): Progress {
  const checked = new Set(progress.checked);
  if (!validIds.has(id) || linkedToClaim(checked, id) || checked.has(id) === selected) return progress;
  if (selected) checked.add(id);
  else checked.delete(id);
  let apparel = progress.apparel;
  if (apparelIds.has(id)) {
    const identified = identifiedApparel(checked);
    if (selected) apparel = Math.max(apparel, identified);
    else if (apparel === identified + 1) apparel = identified;
  }
  return { checked: [...checked], apparel };
}

export function parseBackup(raw: string): Progress {
  if (raw.length > maxBackupBytes || new TextEncoder().encode(raw).length > maxBackupBytes) {
    throw new Error("Backup too large");
  }
  const data = JSON.parse(raw.replace(/^\uFEFF/, ""));
  if (data?.eventId !== eventId || data.version !== 1 || !Array.isArray(data.checked) ||
      !data.checked.every((id: unknown) => typeof id === "string") ||
      !Number.isInteger(data.apparel) || data.apparel < 0 || data.apparel > apparelTotal) {
    throw new Error("Invalid Polar Light backup");
  }
  const checked = new Set<string>(data.checked.filter((id: string) => validIds.has(id)));
  return { checked: [...checked], apparel: Math.max(data.apparel, identifiedApparel(checked)) };
}

export function serializeBackup({ checked, apparel }: Progress) {
  return JSON.stringify({ eventId, version: 1, checked, apparel });
}

export function summarizeProgress({ checked, apparel }: Progress) {
  const selected = new Set(checked);
  function count(kind: "reward" | "bounty" | "owned") {
    const items = records.filter(record => record.kind === kind);
    return { current: items.filter(item => isChecked(selected, item.id)).length, total: items.length };
  }
  return {
    reward: count("reward"),
    bounty: count("bounty"),
    apparel: { current: apparel, total: apparelTotal },
    owned: count("owned"),
  };
}

export function categoryProgress(category: string, checked: Set<string>) {
  const list = records.filter(record => category === "all" || record.category === category);
  return { current: list.filter(record => isChecked(checked, record.id)).length, total: list.length };
}

function normalize(value: string) {
  return value.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function filterGroups(category: string, status: string, query: string, checked: Set<string>) {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  return groups.filter(group => category === "all" || group.category === category).map(group => {
    const visible = group.items.filter(item => {
      const selected = isChecked(checked, item.id);
      if (status === "checked" && !selected) return false;
      if (status === "unchecked" && selected) return false;
      if (!terms.length) return true;
      const fields = [group.title, item.name, item.tag, item.detail].flatMap(field => [field.ko, field.en]);
      if (group.id === "gear-cache") fields.push(group.intro.ko, group.intro.en);
      if (item.id === "hunter-mask") fields.push("저체온증 마스크 (가칭)");
      if (item.id === "frosty-krampus") fields.push("프로스티 크람푸스 마스크");
      if (item.name.ko.endsWith("헤드기어")) fields.push("머리 장식");
      if (item.name.ko.endsWith("부츠")) fields.push("장화");
      if (item.id === "community-headgear" || item.id === "community-trophy") fields.push("강화");
      const keywords = normalize([...fields, bossNames.get(item.id)].join(" "));
      return terms.every(term => keywords.includes(term));
    });
    return { ...group, visible };
  }).filter(group => group.visible.length > 0);
}
