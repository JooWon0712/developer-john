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
const { groups, categories, apparelSections } = await import(rewardsUrl);
const { apparelTotal, categoryProgress, filterGroups, parseBackup, serializeBackup, storageKey, summarizeProgress, updateCheck } =
  await import(moduleUrl("progress", rewardsUrl));
const items = groups.flatMap(group => group.items);
const ids = items.map(item => item.id);

test("Polar Light counts free claims separately from bounties, prior ownership and apparel", () => {
  assert.equal(ids.length, 98);
  assert.equal(new Set(ids).size, ids.length);
  const exclude = ["login-survive-fest-expedition", "brumal", "holiday-1", "owned-ravenous", "bounty-1"];
  assert.equal(summarizeProgress({ checked: exclude, apparel: 42 }).reward.current, 0);
  const checked = [...exclude, "login-mask"];
  assert.deepEqual(categoryProgress("donation", new Set(checked)), { current: 2, total: 15 });
  assert.deepEqual(summarizeProgress({ checked, apparel: 42 }), {
    reward: { current: 1, total: 38 }, bounty: { current: 1, total: 3 },
    apparel: { current: 42, total: 42 }, owned: { current: 1, total: 9 },
  });
  for (const count of Object.values(summarizeProgress({ checked: ids, apparel: 42 }))) {
    assert.equal(count.current, count.total);
  }
  assert.deepEqual(Object.keys(categories).map(key => categoryProgress(key, new Set()).total), [98, 8, 11, 15, 42, 2, 5, 15]);
});

test("all nine gear claims imply ownership without overwriting direct checks", () => {
  const pairs = [
    ["treasury-ravenous", "owned-ravenous"], ["treasury-steel", "owned-steel"],
    ["treasury-vindicator", "owned-vindicator"], ["treasury-prima", "owned-prima"],
    ["donate-20", "owned-stack"], ["donate-60", "owned-shroud"], ["community-enforcer", "owned-enforcer"],
    ["blizzard", "owned-blizzard"], ["blizzard-proto", "owned-blizzard-proto"],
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
    assert.equal(categoryProgress("gear", checks).current, claim.startsWith("treasury-") || claim.startsWith("blizzard") ? 2 : 1);
    assert.deepEqual(updateCheck(received, claim, false), empty);
    const manual = updateCheck(empty, owner, true);
    assert.equal(summarizeProgress(manual).reward.current, 0);
    const both = parseBackup(serializeBackup(updateCheck(manual, claim, true)));
    assert.equal(summarizeProgress(both).owned.current, 1);
    assert.deepEqual(updateCheck(both, owner, false), both);
    assert.deepEqual(updateCheck(both, claim, false), manual);
  }
  const all = { checked: pairs.map(([claim]) => claim), apparel: 0 };
  assert.deepEqual(summarizeProgress(all).owned, { current: 9, total: 9 });
  assert.equal(summarizeProgress({ checked: ["donate-100", "donate-150"], apparel: 0 }).owned.current, 0);
});

test("the collection has 42 unique slots and only the original mask also counts as a reward", () => {
  const collection = apparelSections.flatMap(section => section.items);
  assert.equal(apparelTotal, 42);
  assert.deepEqual(apparelSections.map(section => section.items.length), [6, 6, 6, 6, 7, 1, 5, 5]);
  assert.equal(collection.length, 42);
  assert.equal(collection.filter(item => item.picture).length, 37);
  assert.equal(filterGroups("apparel", "all", "", new Set()).flatMap(group => group.visible).length, 42);
  assert.equal(items.filter(item => item.picture).length, 67);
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
  progress = updateCheck(progress, "frosty-krampus", false);
  assert.equal(progress.apparel, 41);
  assert.equal(summarizeProgress(progress).reward.current, 1);
  assert.deepEqual(updateCheck(progress, "frosty-krampus", false), progress);
});

test("old count-only saves keep their total without assigning arbitrary items", () => {
  const original = { eventId: "polar-light-2026", version: 1, checked: ["hunter-mask", "apparel-trophy"], apparel: 2 };
  let p = parseBackup(JSON.stringify(original));
  assert.deepEqual(p.checked, original.checked);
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
    checked: ["login-mask", "login-survive-fest-expedition", "donate-125", "twitch-polar-1", "owned-blizzard-proto"],
  };
  const restored = parseBackup(JSON.stringify(backup));
  assert.deepEqual(JSON.parse(serializeBackup(restored)), backup);
  assert.deepEqual(parseBackup(serializeBackup({ checked: ids, apparel: 42 })), { checked: ids, apparel: 42 });
  const duplicates = { ...backup, checked: ["login-mask", "unknown", "login-mask"] };
  assert.deepEqual(parseBackup(JSON.stringify(duplicates)).checked, ["login-mask"]);
  for (const bad of [{ eventId: "other" }, { version: 2 }, { checked: [0] }, { apparel: -1 }, { apparel: 43 }, { apparel: 1.5 }]) {
    assert.throws(() => parseBackup(JSON.stringify({ ...backup, ...bad })));
  }
  assert.throws(() => parseBackup(" ".repeat(65536) + JSON.stringify(backup)));
});

test("search matches both languages, with category and status applied together", () => {
  const checked = new Set(["login-mask", "treasury-steel"]);
  const find = (query, category = "all", status = "all") =>
    filterGroups(category, status, query, checked).flatMap(group => group.visible.map(item => item.id));
  assert.deepEqual(find("한파 마스크"), ["login-mask"]);
  assert.deepEqual(find("cold weave", "donation", "checked"), ["login-mask"]);
  assert.deepEqual(find("Cold Wave", "donation", "unchecked"), []);
  assert.deepEqual(find("jokull patch", "boss"), ["jokull-patch"]);
  assert.deepEqual(find("겨울의 마스크"), ["brumal"]);
  assert.deepEqual(find("프리미엄 번들 마스크"), ["brumal"]);
  assert.deepEqual(find("Premium Bundle Mask"), ["brumal"]);
  assert.deepEqual(find("hypothermia"), ["hunter-mask"]);
  assert.deepEqual(find("Coldblooded"), ["hunter-mask"]);
  assert.deepEqual(find("블리자드 일반"), ["blizzard", "owned-blizzard"]);
  assert.deepEqual(find("calor gloves", "apparel"), ["apparel-calor-gloves"]);
  assert.deepEqual(find("요쿨 염색", "apparel"), ["apparel-dye-jokull"]);
  assert.deepEqual(find("로라이트", "apparel").length, 8);
  assert.deepEqual(find("frosty krampus", "apparel"), ["frosty-krampus"]);
  assert.deepEqual(find("스틸", "gear", "unchecked"), []);
  assert.deepEqual(find("", "all", "checked"), ["login-mask", "treasury-steel", "owned-steel"]);
  for (const { name, detail, tag, picture } of items) {
    for (const field of [name, detail, tag]) assert.ok(field.ko && field.en);
    if (picture) assert.ok(readFileSync(new URL(`../public/games/the-division-2/polar-light-2026/assets/${picture.file}`, import.meta.url)).length);
  }
});
