import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import test from "node:test";

function moduleUrl(name, rewardsUrl) {
  let source = readFileSync(new URL(`../src/features/division2/polar-light/${name}.ts`, import.meta.url), "utf8");
  if (rewardsUrl) source = source.replace('"./rewards"', JSON.stringify(rewardsUrl));
  return "data:text/javascript;base64," + Buffer.from(stripTypeScriptTypes(source)).toString("base64");
}

const rewardsUrl = moduleUrl("rewards");
const { groups, categories, apparelSections, bossSections, bountySections, donationSections, loginDropSections } = await import(rewardsUrl);
const { apparelTotal, categoryProgress, filterGroups, parseBackup, serializeBackup, storageKey, summarizeProgress, updateCheck } =
  await import(moduleUrl("progress", rewardsUrl));
const items = groups.flatMap(group => group.items);
const ids = items.map(item => item.id);
const savedIds = items.filter(item => !item.sharedWith).map(item => item.id);

test("Polar Light counts free claims separately from bounties, prior ownership and apparel", () => {
  assert.equal(ids.length, 108);
  assert.equal(savedIds.length, 107);
  assert.ok(items.every(item => !item.sharedWith || savedIds.includes(item.sharedWith)));
  assert.equal(new Set(ids).size, ids.length);
  const exclude = ["login-survive-fest-expedition", "brumal", "holiday-1", "owned-vindicator", "bounty-1"];
  assert.equal(summarizeProgress({ checked: exclude, apparel: 42 }).reward.current, 0);
  const checked = [...exclude, "login-mask"];
  assert.deepEqual(categoryProgress("login-drops", new Set(checked)), { current: 2, total: 7 });
  assert.deepEqual(categoryProgress("donation", new Set(checked)), { current: 0, total: 13 });
  assert.deepEqual(summarizeProgress({ checked, apparel: 42 }), {
    reward: { current: 1, total: 52 }, bounty: { current: 1, total: 3 },
    apparel: { current: 42, total: 42 }, owned: { current: 1, total: 4 },
  });
  for (const count of Object.values(summarizeProgress({ checked: ids, apparel: 42 }))) {
    assert.equal(count.current, count.total);
  }
});

test("reward categories and groups follow the event order with separate progress", () => {
  const checked = new Set(["login-mask", "donate-125", "community-headgear", "bounty-1", "unleashed-drone", "holiday-1"]);
  const sections = category => filterGroups(category, "all", "", checked).map(group => group.id);
  assert.deepEqual(Object.keys(categories).map(key => [key, categoryProgress(key, checked).total]), [
    ["all", 107], ["projects", 5], ["login-drops", 7], ["bounty", 22], ["boss", 11],
    ["donation", 13], ["apparel", 43], ["gear", 6], ["extras", 1],
  ]);
  assert.deepEqual(sections("all"), [
    "projects", "login-drops", "bounty",
    "bosses", "donation", "apparel", "gear-cache", "owned", "paid",
  ]);
  assert.deepEqual(sections("login-drops"), ["login-drops"]);
  assert.deepEqual(loginDropSections.map(section => [section.id, section.items.length]), [["login", 2], ["drops", 5]]);
  assert.deepEqual(sections("donation"), ["donation"]);
  assert.deepEqual(sections("bounty"), ["bounty"]);
  assert.deepEqual(bountySections.map(section => section.items.length), [3, 5, 6, 3, 1, 4]);
  assert.deepEqual(donationSections.map(section => section.items.length), [10, 3]);
  assert.deepEqual(sections("projects"), ["projects"]);
  assert.deepEqual(categoryProgress("bounty", checked), { current: 2, total: 22 });
  assert.deepEqual(categoryProgress("projects", checked), { current: 1, total: 5 });
  assert.deepEqual(categoryProgress("boss", checked), { current: 0, total: 11 });
  assert.deepEqual(categoryProgress("login-drops", checked), { current: 1, total: 7 });
  assert.deepEqual(categoryProgress("donation", checked), { current: 2, total: 13 });
});

test("all six core schematics can be found by name or boss without duplicating a reward", () => {
  const expected = [
    ["drifa", "드리파", "weapon", "무기 대미지", "Weapon Damage"],
    ["jokull", "요쿨", "armor", "방어도", "Armor"],
    ["coldblooded", "냉혈한", "skill", "스킬 등급", "Skill Tier"],
  ];
  const checked = new Set(["weapon-set", "armor-brand", "skill-set"]);
  const find = (query, status = "all") => filterGroups("boss", status, query, checked).flatMap(group => group.visible);
  assert.equal(find("설계도").length, 6);
  assert.equal(find("Core schematic").length, 6);
  for (const [group, boss, id, ko, en] of expected) {
    const pair = find(boss + " 설계도");
    assert.deepEqual(pair.map(item => item.id), [id + "-set", id + "-brand"]);
    assert.deepEqual(pair.map(item => item.name.ko), ["장비 코어: " + ko, "브랜드 코어: " + ko]);
    assert.deepEqual(pair.map(item => item.name.en), ["Gear Core: " + en, "Brand Core: " + en]);
    assert.deepEqual(pair.map(item => item.picture), [
      { file: "gear-set-schematic.svg", source: "schematicIcons" },
      { file: "brand-set-schematic.svg", source: "schematicIcons" },
    ]);
    assert.deepEqual(find(group + " schematic", "checked"), pair.filter(item => checked.has(item.id)));
    assert.deepEqual(find(group + " schematic", "unchecked"), pair.filter(item => !checked.has(item.id)));
  }
});

test("both boss masks use the inventory names and Exotic classification in both languages", () => {
  const find = query => filterGroups("boss", "all", query, new Set()).flatMap(group => group.visible);
  const masks = find("특급 마스크");
  assert.deepEqual(masks.map(item => item.name.ko), ["드리파 언리시드 헤드기어", "저체온 마스크"]);
  assert.deepEqual(find("Exotic mask"), masks);
  assert.deepEqual(masks.map(item => item.id), ["drifa-mask", "hunter-mask"]);
  assert.deepEqual(masks.map(item => item.picture.path), ["masks/drifa-unleashed-headgear", "masks/hypothermia-mask"]);
});

test("the in-game Jökull patch keeps its original check separate from armor schematics and apparel caches", () => {
  const patch = items.find(item => item.id === "jokull-patch");
  assert.equal(patch.name.ko, "요쿨");
  assert.equal(patch.tag.ko, "의류 · 휘장");
  assert.deepEqual(patch.picture, { file: "jokull-patch.webp", source: "capture" });
  const saved = parseBackup(serializeBackup({ checked: [patch.id], apparel: 0 }));
  const checked = new Set(saved.checked);
  const find = status => filterGroups("boss", status, "요쿨", checked).flatMap(group => group.visible.map(item => item.id));
  assert.deepEqual(find("checked"), ["jokull-patch"]);
  assert.deepEqual(find("unchecked"), ["armor-set", "armor-brand"]);
  assert.equal(summarizeProgress(saved).apparel.current, 0);
});

test("Cold Cash and the boss share one Coldblooded patch in totals, saved checks and old backups", () => {
  const boss = "coldblooded-patch";
  const bounty = "treasury-coldblooded-patch";
  const empty = { checked: [], apparel: 0 };
  const fromCache = updateCheck(empty, bounty, true);
  const legacy = parseBackup(serializeBackup({ checked: [boss], apparel: 0 }));
  assert.deepEqual(fromCache, legacy);
  assert.deepEqual(updateCheck(fromCache, boss, true), legacy);
  assert.deepEqual(updateCheck(legacy, bounty, false), empty);
  assert.deepEqual(updateCheck(fromCache, boss, false), empty);
  const checked = new Set(legacy.checked);
  assert.deepEqual(summarizeProgress(fromCache).reward, { current: 1, total: 52 });
  for (const [category, total] of [["all", 107], ["bounty", 22], ["boss", 11]]) {
    assert.deepEqual(categoryProgress(category, checked), { current: 1, total });
  }
  for (const [category, id] of [["bounty", bounty], ["boss", boss]]) {
    const find = status => filterGroups(category, status, "냉혈한 휘장", checked).flatMap(g => g.visible.map(item => item.id));
    assert.deepEqual(find("checked"), [id]);
    assert.deepEqual(find("unchecked"), []);
  }
});

test("the Cold Cash Krampus patch and Frosty Krampus mask have independent progress", () => {
  const patch = "krampus-patch";
  const mask = "frosty-krampus";
  const find = query => filterGroups("all", "all", query, new Set()).flatMap(g => g.visible.map(item => item.id));
  assert.deepEqual(find("크람푸스"), [patch, mask]);
  assert.deepEqual(find("크람푸스 팔 휘장"), [patch]);
  assert.deepEqual(find("Krampus Arm Patch"), [patch]);
  assert.deepEqual(find("크람푸스 마스크"), [mask]);
  const entry = bountySections.find(section => section.id === "treasury-patch").items.find(item => item.id === patch);
  assert.deepEqual(entry.picture, { file: "krampus-patch.webp", source: "capture" });
  const justPatch = updateCheck({ checked: [], apparel: 0 }, patch, true);
  assert.equal(summarizeProgress(justPatch).reward.current, 1);
  assert.equal(justPatch.apparel, 0);
  const both = parseBackup(serializeBackup(updateCheck(justPatch, mask, true)));
  assert.equal(summarizeProgress(both).reward.current, 2);
  assert.equal(both.apparel, 1);
  assert.deepEqual(updateCheck(both, mask, false), justPatch);
  assert.deepEqual(updateCheck(both, patch, false), { checked: [mask], apparel: 1 });
});

test("the Coldblooded patch and the six White Tusk skins count as seven separate free rewards", () => {
  const patchId = "coldblooded-patch";
  const skinIds = ["demolitionist", "firewall", "gunner", "sharpshooter", "survivalist", "technician"]
    .map(specialization => "white-tusk-" + specialization);
  const coldblooded = bossSections.find(boss => boss.id === "coldblooded");
  const patch = coldblooded.items.find(item => item.id === patchId);
  assert.deepEqual(patch.name, { ko: "냉혈한 휘장", en: "Coldblooded" });
  assert.equal(patch.picture.file, "coldblooded-patch.webp");
  assert.equal(bossSections.flatMap(boss => boss.items).filter(item => item.id === patchId).length, 1);

  const checked = new Set([patchId, ...skinIds]);
  const find = (category, status, query) =>
    filterGroups(category, status, query, checked).flatMap(group => group.visible.map(item => item.id));
  assert.deepEqual(find("bounty", "all", "White Tusk"), skinIds);
  assert.deepEqual(find("bounty", "checked", "화이트 터스크"), skinIds);
  assert.deepEqual(find("bounty", "checked", "White Tusk"), skinIds);
  assert.deepEqual(find("bounty", "unchecked", "White Tusk"), []);
  assert.deepEqual(find("apparel", "all", "White Tusk"), []);
  for (const [id, ko, en] of [
    ["white-tusk-demolitionist", "유탄발사기 스킨", "White Tusk Demolitionist"],
    ["white-tusk-technician", "미사일 발사기 스킨", "White Tusk Technician"],
  ]) {
    const skin = items.find(item => item.id === id);
    assert.deepEqual(skin.name, { ko, en });
    assert.match(skin.detail.ko, /획득 확인/);
    assert.deepEqual(find("bounty", "all", en), [id]);
    assert.deepEqual(find("bounty", "all", ko), [id]);
  }
  assert.deepEqual(find("bounty", "all", "미확인").filter(id => skinIds.includes(id)), skinIds.slice(1, 5));
  assert.deepEqual(find("boss", "checked", "냉혈한 휘장"), [patchId]);
  const art = [patch, ...items.filter(item => skinIds.includes(item.id))];
  for (const item of art) {
    assert.match(item.picture.file, /\.webp$/);
    const image = readFileSync(new URL(`../public/games/the-division-2/polar-light-2026/assets/${item.picture.file}`, import.meta.url));
    assert.equal(image.toString("ascii", 0, 4), "RIFF", item.id);
    assert.equal(image.toString("ascii", 8, 12), "WEBP", item.id);
  }
  assert.equal(new Set(art.map(item => item.picture.file)).size, art.length);
  const summary = summarizeProgress({ checked: [...checked], apparel: 0 });
  assert.deepEqual(summary.reward, { current: 7, total: 52 });
  assert.deepEqual(summary.apparel, { current: 0, total: 42 });
});

test("the five Santa items and four Polar Light patches have transparent WebP images", () => {
  const santaFiles = ["hat", "beard", "jacket", "pants", "boots"].map(part => `santa-${part}.webp`);
  const santa = groups.find(group => group.id === "bounty").items.filter(item => item.id.startsWith("santa-"));
  assert.deepEqual(santa.map(item => item.picture.file), santaFiles);
  const patchFiles = ["drifa", "coldblooded", "krampus", "jokull"].map(name => `${name}-patch.webp`);
  for (const file of [...santaFiles, ...patchFiles]) {
    const image = readFileSync(new URL(`../public/games/the-division-2/polar-light-2026/assets/${file}`, import.meta.url));
    assert.equal(image.toString("ascii", 0, 4), "RIFF", file);
    assert.equal(image.toString("ascii", 8, 12), "WEBP", file);
    const chunk = image.toString("ascii", 12, 16);
    // Extended WebP stores the transparency flag in VP8X, and lossless WebP stores it in the image header.
    const hasAlpha = (chunk === "VP8X" && (image[20] & 0x10) !== 0)
      || (chunk === "VP8L" && (image.readUInt32LE(21) & 0x10000000) !== 0);
    assert.ok(hasAlpha, file);
  }
});

test("five reward checks imply ownership of four weapons without overwriting direct checks", () => {
  const pairs = [
    ["treasury-vindicator", "owned-vindicator"], ["treasury-prima", "owned-prima"],
    ["treasury-steel", "owned-steel"],
    ["blizzard", "owned-blizzard"], ["blizzard-proto", "owned-blizzard"],
  ];
  const empty = { checked: [], apparel: 0 };
  for (const [claim, owner] of pairs) {
    const received = updateCheck(empty, claim, true);
    assert.deepEqual(received.checked, [claim]);
    const summary = summarizeProgress(received);
    assert.equal(summary.reward.current, 1);
    assert.equal(summary.owned.current, 1);
    const checks = new Set(received.checked);
    const owned = filterGroups("gear", "checked", "", checks).find(group => group.id === "owned");
    assert.deepEqual(owned.visible.map(item => item.id), [owner]);
    assert.equal(categoryProgress("all", checks).current, 2);
    assert.equal(categoryProgress("gear", checks).current, claim.startsWith("blizzard") ? 2 : 1);
    assert.deepEqual(updateCheck(received, claim, false), empty);
    const manual = updateCheck(empty, owner, true);
    assert.equal(summarizeProgress(manual).reward.current, 0);
    const both = parseBackup(serializeBackup(updateCheck(manual, claim, true)));
    assert.equal(summarizeProgress(both).owned.current, 1);
    assert.deepEqual(updateCheck(both, owner, false), both);
    assert.deepEqual(updateCheck(both, claim, false), manual);
  }
  const all = { checked: pairs.map(([claim]) => claim), apparel: 0 };
  assert.deepEqual(summarizeProgress(all).owned, { current: 4, total: 4 });
  assert.equal(summarizeProgress(all).reward.current, 5);
  const other = { checked: ["treasury-ravenous", "donate-20", "donate-60", "donate-100", "donate-150", "community-enforcer"], apparel: 0 };
  assert.equal(summarizeProgress(other).owned.current, 0);
  assert.equal(summarizeProgress(other).reward.current, 6);
});

test("old ownership checks round-trip without counting hidden gear or double-counting Blizzard", () => {
  const hidden = ["owned-ravenous", "owned-stack", "owned-shroud", "owned-enforcer"];
  for (const previous of [["owned-blizzard-proto"], ["owned-blizzard", "owned-blizzard-proto"]]) {
    const saved = { checked: [...hidden, ...previous], apparel: 0 };
    const restored = parseBackup(serializeBackup(saved));
    assert.deepEqual(restored, saved);
    assert.deepEqual(summarizeProgress(restored).owned, { current: 1, total: 4 });
    assert.equal(categoryProgress("all", new Set(restored.checked)).current, 1);
    const linked = updateCheck(restored, "blizzard", true);
    assert.deepEqual(updateCheck(linked, "blizzard", false), saved);
    const cleared = updateCheck(restored, "owned-blizzard", false);
    assert.deepEqual(cleared.checked, hidden);
    assert.equal(summarizeProgress(cleared).owned.current, 0);
    assert.deepEqual(parseBackup(serializeBackup(cleared)), cleared);
  }
});

test("the apparel category lists the completion reward before the 42 cache items", () => {
  const collection = apparelSections.flatMap(section => section.items);
  const find = (category, status = "all", query = "", checked = new Set()) =>
    filterGroups(category, status, query, checked).flatMap(group => group.visible.map(item => item.id));
  assert.equal(apparelTotal, 42);
  assert.deepEqual(apparelSections.map(section => section.items.length), [6, 6, 6, 6, 7, 1, 5, 5]);
  assert.equal(collection.length, 42);
  assert.ok(collection.every(item => item.picture));
  assert.equal(new Set(collection.map(item => item.picture.file)).size, 42);
  assert.deepEqual(find("apparel"), ["apparel-trophy", ...collection.map(item => item.id)]);
  assert.deepEqual(find("apparel", "all", "드리파 백팩 장식"), ["apparel-trophy"]);
  assert.equal(items.find(item => item.id === "apparel-trophy").shortName.ko, "드리파");
  assert.deepEqual(find("bounty", "all", "드리파 휘장"), ["drifa-patch"]);
  assert.deepEqual(find("bounty", "all", "프리마돈나"), ["treasury-prima"]);
  assert.deepEqual(find("bounty", "all", "프리마 돈나"), ["treasury-prima"]);
  assert.deepEqual(find("extras"), ["brumal"]);
  assert.equal(items.filter(item => item.picture && !item.sharedWith).length, 97);
  assert.equal(items.filter(item => item.id === "frosty-krampus").length, 1);
  assert.ok(!collection.some(item => ["apparel-trophy", "brumal"].includes(item.id)));
  let progress = { checked: [], apparel: 0 };
  for (const [i, item] of collection.entries()) {
    progress = updateCheck(progress, item.id, true);
    assert.equal(progress.apparel, i + 1);
    assert.deepEqual(parseBackup(serializeBackup(progress)), progress);
  }
  assert.equal(summarizeProgress(progress).reward.current, 1);
  progress = updateCheck(progress, "apparel-trophy", true);
  assert.equal(progress.apparel, 42);
  assert.equal(summarizeProgress(progress).reward.current, 2);
  const checked = new Set(progress.checked);
  assert.deepEqual(categoryProgress("apparel", checked), { current: 43, total: 43 });
  assert.deepEqual(find("apparel", "checked", "Drifa Backpack Trophy", checked), ["apparel-trophy"]);
  assert.deepEqual(find("apparel", "unchecked", "Drifa Backpack Trophy", checked), []);
  progress = updateCheck(progress, "frosty-krampus", false);
  assert.equal(progress.apparel, 41);
  assert.equal(summarizeProgress(progress).reward.current, 1);
  assert.deepEqual(updateCheck(progress, "frosty-krampus", false), progress);
});

test("old count-only saves keep their total without assigning arbitrary items", () => {
  const original = { eventId: "polar-light-2026", version: 1, checked: ["hunter-mask", "apparel-trophy"], apparel: 2 };
  let p = parseBackup(JSON.stringify(original));
  assert.deepEqual(p.checked, original.checked);
  assert.deepEqual(categoryProgress("apparel", new Set(p.checked)), { current: 1, total: 43 });
  p = updateCheck(p, "apparel-calor-gloves", true);
  assert.equal(p.apparel, 2);
  p = updateCheck(p, "apparel-calor-gloves", false);
  assert.equal(p.apparel, 2);
  p = updateCheck(p, "apparel-dye-jokull", true);
  p = updateCheck(p, "frosty-krampus", true);
  assert.equal(p.apparel, 2);
  p = updateCheck(p, "apparel-skin-jokull", true);
  assert.equal(p.apparel, 3);
  assert.deepEqual(parseBackup(serializeBackup(p)), p);
  assert.equal(parseBackup(JSON.stringify({ ...original, apparel: 0, checked: ["frosty-krampus"] })).apparel, 1);
  const full = parseBackup(JSON.stringify({ ...original, apparel: 42 }));
  assert.deepEqual(full.checked, original.checked);
  assert.equal(updateCheck(full, "frosty-krampus", true).apparel, 42);
});

test("standalone version 1 backups can move between languages without losing checks or apparel", () => {
  assert.equal(storageKey, "division2-polar-light-2026-local-v1");
  const backup = {
    eventId: "polar-light-2026", version: 1, apparel: 25,
    checked: ["login-mask", "login-survive-fest-expedition", "donate-125", "twitch-polar-1", "owned-blizzard-proto", "unleashed-drone"],
  };
  const restored = parseBackup(JSON.stringify(backup));
  assert.deepEqual(JSON.parse(serializeBackup(restored)), backup);
  const complete = { checked: savedIds, apparel: 42 };
  assert.deepEqual(parseBackup(serializeBackup(complete)), complete);
  const repeated = { ...complete, checked: [...savedIds, "treasury-coldblooded-patch"] };
  assert.deepEqual(parseBackup(serializeBackup(repeated)), complete);
  const duplicates = { ...backup, checked: ["login-mask", "unknown", "login-mask"] };
  assert.deepEqual(parseBackup(JSON.stringify(duplicates)).checked, ["login-mask"]);
  const removed = ["treasury-iron-will", "treasury-scorpio", "treasury-busy-little-bee", "treasury-agitator",
    "treasury-overdogs", "treasury-coyote", "treasury-nina"];
  assert.ok(removed.every(id => !ids.includes(id)));
  const olderBackup = { ...backup, checked: [...backup.checked, ...removed] };
  assert.deepEqual(JSON.parse(serializeBackup(parseBackup(JSON.stringify(olderBackup)))), backup);
  for (const bad of [{ eventId: "other" }, { version: 2 }, { checked: [0] }, { apparel: -1 }, { apparel: 43 }, { apparel: 1.5 }]) {
    assert.throws(() => parseBackup(JSON.stringify({ ...backup, ...bad })));
  }
  assert.throws(() => parseBackup(" ".repeat(65536) + JSON.stringify(backup)));
});

test("Polar Light apparel and donation names use consistent Korean equipment terms", () => {
  const names = new Map(items.map(item => [item.id, item.name.ko]));
  for (const [slug, set] of [["calor", "칼로르"], ["antifreeze", "안티프리즈"], ["nightfighter", "나이트파이터"], ["lowlight", "로라이트"]]) {
    assert.equal(names.get(`apparel-${slug}-headgear`), set + " 헤드기어");
    assert.equal(names.get(`apparel-${slug}-boots`), set + " 부츠");
  }
  assert.equal(names.get("apparel-snow-carnival-hat"), "스노우 카니발 모자");
  assert.equal(names.get("apparel-snow-carnival-shoes"), "스노우 카니발 신발");
  assert.equal(names.get("frosty-krampus"), "서리의 크람푸스");
  assert.equal(names.get("donate-10"), "요쿨 부츠");
  assert.equal(names.get("donate-80"), "요쿨 헤드기어");
  assert.equal(names.get("community-headgear"), "요쿨 언리시드 헤드기어");
  assert.equal(names.get("community-trophy"), "드리파 언리시드 백팩 장식");
});

test("search matches both languages, with category and status applied together", () => {
  const checked = new Set(["login-mask", "treasury-steel"]);
  const find = (query, category = "all", status = "all") =>
    filterGroups(category, status, query, checked).flatMap(group => group.visible.map(item => item.id));
  assert.deepEqual(find("한파 마스크"), ["login-mask"]);
  assert.deepEqual(find("cold weave", "login-drops", "checked"), ["login-mask"]);
  assert.deepEqual(find("Cold Wave", "login-drops", "unchecked"), []);
  assert.deepEqual(find("무료 접속", "login-drops"), ["login-mask", "login-survive-fest-expedition"]);
  assert.equal(find("Twitch", "login-drops").length, 5);
  assert.deepEqual(find("트위치", "login-drops"), find("Twitch", "login-drops"));
  assert.deepEqual(find("한파 마스크", "donation"), []);
  assert.deepEqual(find("jokull patch", "boss"), ["jokull-patch"]);
  assert.deepEqual(find("요쿨 의류 휘장", "boss"), ["jokull-patch"]);
  assert.deepEqual(find("요쿨 팔 휘장", "boss"), ["jokull-patch"]);
  assert.deepEqual(find("겨울의 마스크"), ["brumal"]);
  assert.deepEqual(find("프리미엄 번들 마스크"), ["brumal"]);
  assert.deepEqual(find("Premium Bundle Mask"), ["brumal"]);
  for (const [id, ko, en] of [["bounty-2", "냉동 화물", "Frozen Shipment"], ["bounty-3", "콜드캐시", "Cold Cash"]]) {
    assert.deepEqual(items.find(item => item.id === id).name, { ko, en });
    assert.ok(find(ko, "bounty").includes(id));
    assert.ok(find(en, "bounty").includes(id));
  }
  assert.deepEqual(find("hypothermia"), ["hunter-mask"]);
  const coldblooded = ["hunter-mask", "skill-set", "skill-brand", "coldblooded-patch", "treasury-coldblooded-patch"].sort();
  assert.deepEqual(find("냉혈한").sort(), coldblooded);
  assert.deepEqual(find("콜드블러디드"), find("냉혈한"));
  assert.deepEqual(find("콜드블러디드 헌터"), find("냉혈한"));
  assert.deepEqual(find("냉혈한 헌터"), find("냉혈한"));
  assert.deepEqual(find("저체온 마스크"), ["hunter-mask"]);
  assert.deepEqual(find("저체온증 마스크"), ["hunter-mask"]);
  assert.deepEqual(find("브랜드 코어: 스킬 등급"), ["skill-brand"]);
  assert.deepEqual(find("Coldblooded").sort(), coldblooded);
  assert.deepEqual(find("Coldblooded Mask"), ["hunter-mask"]);
  assert.deepEqual(find("블리자드 일반"), ["blizzard", "owned-blizzard"]);
  assert.deepEqual(find("블리자드 프로토타입"), ["blizzard-proto", "owned-blizzard"]);
  assert.deepEqual(find("냉각 장치", "gear"), ["blizzard", "owned-blizzard"]);
  assert.deepEqual(find("Polarizer", "gear"), ["blizzard", "owned-blizzard"]);
  assert.deepEqual(find("헤이븐 극광 열쇠", "gear"), ["blizzard", "blizzard-proto"]);
  assert.deepEqual(find("Haven event vendor Polar Keys", "gear"), ["blizzard", "blizzard-proto"]);
  assert.deepEqual(find("calor gloves", "apparel"), ["apparel-calor-gloves"]);
  assert.deepEqual(find("요쿨 염색", "apparel"), ["apparel-dye-jokull"]);
  assert.deepEqual(find("로라이트", "apparel").length, 8);
  assert.deepEqual(find("frosty krampus", "apparel"), ["frosty-krampus"]);
  assert.deepEqual(find("서리의 크람푸스", "apparel"), ["frosty-krampus"]);
  assert.deepEqual(find("프로스티 크람푸스 마스크"), ["frosty-krampus"]);
  assert.deepEqual(find("로라이트 머리 장식"), ["apparel-lowlight-headgear"]);
  assert.deepEqual(find("로라이트 헤드기어"), ["apparel-lowlight-headgear"]);
  assert.deepEqual(find("요쿨 장화"), ["donate-10"]);
  assert.deepEqual(find("강화 요쿨 머리 장식"), ["community-headgear"]);
  assert.deepEqual(find("강화 드리파 백팩 장식"), ["community-trophy"]);
  assert.deepEqual(find("스틸", "gear", "unchecked"), []);
  assert.deepEqual(find("", "all", "checked"), ["login-mask", "treasury-steel", "owned-steel"]);
  for (const { name, detail, tag, picture } of items) {
    for (const field of [name, detail, tag]) assert.ok(field.ko && field.en);
    if (picture) assert.ok(readFileSync(new URL(`../public/games/the-division-2/polar-light-2026/assets/${picture.file}`, import.meta.url)).length);
  }
});
