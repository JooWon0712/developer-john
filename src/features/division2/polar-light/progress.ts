import { groups } from "./rewards";

// Keep the original standalone checklist's storage and JSON format.
export const eventId = "polar-light-2026";
export const storageKey = "division2-polar-light-2026-local-v1";
export const maxBackupBytes = 64 * 1024;
export const apparelTotal = 42;
export type Progress = { checked: string[]; apparel: number };

const records = groups.flatMap(group => group.items.map(item => ({
  id: item.id, kind: item.kind ?? group.kind, category: group.category,
})));
const validIds = new Set(records.map(record => record.id));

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
  return { checked: [...checked], apparel: data.apparel };
}

export function serializeBackup({ checked, apparel }: Progress) {
  return JSON.stringify({ eventId, version: 1, checked, apparel });
}

export function summarizeProgress({ checked, apparel }: Progress) {
  const selected = new Set(checked);
  function count(kind: "reward" | "bounty" | "owned") {
    const items = records.filter(record => record.kind === kind);
    return { current: items.filter(item => selected.has(item.id)).length, total: items.length };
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
  return { current: list.filter(record => checked.has(record.id)).length, total: list.length };
}

function normalize(value: string) {
  return value.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

export function filterGroups(category: string, status: string, query: string, checked: Set<string>) {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  return groups.filter(group => category === "all" || group.category === category).map(group => {
    const visible = group.items.filter(item => {
      if (status === "checked" && !checked.has(item.id)) return false;
      if (status === "unchecked" && checked.has(item.id)) return false;
      if (!terms.length) return true;
      const fields = [group.title, item.name, item.tag, item.detail];
      const keywords = normalize(fields.map(field => field.ko + " " + field.en).join(" "));
      return terms.every(term => keywords.includes(term));
    });
    return { ...group, visible };
  }).filter(group => group.visible.length > 0);
}
