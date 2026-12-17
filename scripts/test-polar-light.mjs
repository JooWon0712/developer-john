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
const { groups, categories } = await import(rewardsUrl);
const { categoryProgress, filterGroups, parseBackup, serializeBackup, storageKey, summarizeProgress } =
  await import(moduleUrl("progress", rewardsUrl));
const items = groups.flatMap(group => group.items);
const ids = items.map(item => item.id);

test("Polar Light counts free claims separately from bounties, prior ownership and apparel", () => {
  assert.equal(ids.length, 57);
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
  assert.deepEqual(Object.keys(categories).map(key => categoryProgress(key, new Set()).total), [57, 8, 11, 15, 3, 5, 15]);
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
  assert.deepEqual(find("스틸", "gear", "unchecked"), ["owned-steel"]);
  assert.deepEqual(find("", "all", "checked"), ["login-mask", "treasury-steel"]);
  for (const { name, detail, tag, picture } of items) {
    for (const field of [name, detail, tag]) assert.ok(field.ko && field.en);
    if (picture) assert.ok(readFileSync(new URL(`../public/games/the-division-2/polar-light-2026/assets/${picture.file}`, import.meta.url)).length);
  }
});
