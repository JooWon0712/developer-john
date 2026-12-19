import { apparelSections, bossSections, bountySections, donationSections, gearClaims, groups, loginDropSections } from "./rewards";

// Keep the original standalone checklist's storage and JSON format.
export const eventId = "polar-light-2026";
export const storageKey = "division2-polar-light-2026-local-v1";
export const maxBackupBytes = 64 * 1024;
const apparelIds = new Set(apparelSections.flatMap(section => section.items.map(item => item.id)));
export const apparelTotal = apparelIds.size;
export type Progress = { checked: string[]; apparel: number };

// Multiple locations can show the same reward. Persist and count it once.
const placements = groups.flatMap(group => group.items.map(item => ({
  id: item.id, kind: item.kind ?? group.kind, category: group.category, sharedWith: item.sharedWith,
})));
const records = placements.filter(record => !record.sharedWith);
const sharedChecks = new Map(placements.flatMap(({ id, sharedWith }) => sharedWith ? [[id, sharedWith] as const] : []));
const savedId = (id: string) => sharedChecks.get(id) ?? id;
const validIds = new Set(records.map(record => record.id));
// Keep previous manual checks in backups, without adding hidden gear to current totals.
const previousGearIds = new Set(["owned-ravenous", "owned-stack", "owned-shroud", "owned-enforcer", "owned-blizzard-proto"]);
const sectionNames = new Map([...loginDropSections, ...bountySections, ...donationSections].flatMap(section =>
  section.items.map(item => [item.id, [section.title.ko, section.title.en].join(" ")] as const)));
const bossNames = new Map(bossSections.flatMap(boss => {
  const names = [boss.title.ko, boss.title.en, boss.alias].join(" ");
  return boss.items.map(item => [item.id, names] as const);
}));

// Only direct checks are stored. Derive ownership so removing a claim preserves prior gear.
export function linkedToClaim(checked: Set<string>, id: string) {
  return gearClaims.get(id)?.some(claim => checked.has(claim)) ?? false;
}

export function directlyChecked(checked: Set<string>, id: string) {
  return checked.has(savedId(id)) || (id === "owned-blizzard" && checked.has("owned-blizzard-proto"));
}

export function isChecked(checked: Set<string>, id: string) {
  return directlyChecked(checked, id) || linkedToClaim(checked, id);
}

export function identifiedApparel(checked: Set<string>) {
  return [...checked].filter(id => apparelIds.has(id)).length;
}

// Old saves only specify a total. Assign those slots first without guessing the items.
export function updateCheck(progress: Progress, itemId: string, selected: boolean): Progress {
  const id = savedId(itemId);
  const checked = new Set(progress.checked);
  if (!validIds.has(id) || linkedToClaim(checked, id) || directlyChecked(checked, id) === selected) return progress;
  if (selected) checked.add(id);
  else {
    checked.delete(id);
    if (id === "owned-blizzard") checked.delete("owned-blizzard-proto");
  }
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
  const checked = new Set<string>(data.checked.map(savedId).filter((id: string) => validIds.has(id) || previousGearIds.has(id)));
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
  const list = category === "all" ? records : placements.filter(record => record.category === category);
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
      const fields = [item.name, item.tag, item.detail].flatMap(field => [field.ko, field.en]);
      // Match the specific login or Twitch section instead of both halves of the combined title.
      if (group.id !== "login-drops") fields.push(group.title.ko, group.title.en);
      if (group.category === "bounty" && item.kind !== "bounty") fields.push("현상수배 보물 상자 콜드캐시 Cold Cash Treasury Caches Bounty");
      if (item.id.startsWith("santa-")) fields.push("복각 의류 Returning Apparel");
      if (item.id.startsWith("white-tusk-")) fields.push("화이트 터스크 전문화 무기 스킨 White Tusk Specialization Weapon Skins");
      if (item.id === "treasury-prima" || item.id === "owned-prima") fields.push("프리마돈나");
      if (item.id === "drifa-patch") fields.push("드리파 팔 휘장");
      if (group.id === "gear-cache") fields.push(group.intro.ko, group.intro.en);
      if (item.id === "hunter-mask") fields.push("저체온증 마스크 (가칭)");
      if (item.id === "frosty-krampus") fields.push("프로스티 크람푸스 마스크");
      if (item.name.ko.endsWith("헤드기어")) fields.push("머리 장식");
      if (item.name.ko.endsWith("부츠")) fields.push("장화");
      if (item.id === "community-headgear" || item.id === "community-trophy") fields.push("강화");
      const keywords = normalize([...fields, sectionNames.get(item.id), bossNames.get(savedId(item.id))].join(" "));
      return terms.every(term => keywords.includes(term));
    });
    return { ...group, visible };
  }).filter(group => group.visible.length > 0);
}
