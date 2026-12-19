import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { runInNewContext } from "node:vm";
import babel from "next/dist/compiled/babel/core.js";
import presetTypeScript from "next/dist/compiled/babel/preset-typescript.js";
import presetReact from "next/dist/compiled/babel/preset-react.js";
import transformModules from "next/dist/compiled/babel/plugin-transform-modules-commonjs.js";

const feature = "src/features/division2";
const compiled = new Map();

function loadModule(path, imports = {}, globals = {}) {
  if (!compiled.has(path)) {
    const source = readFileSync(new URL(`../${feature}/${path}`, import.meta.url), "utf8");
    compiled.set(path, babel.transformSync(source, {
      babelrc: false, configFile: false, filename: path,
      presets: [presetTypeScript, [presetReact, { runtime: "automatic" }]], plugins: [transformModules],
    }).code);
  }
  const module = { exports: {} };
  runInNewContext(compiled.get(path), {
    ...globals, module, exports: module.exports,
    require(name) {
      assert.ok(Object.hasOwn(imports, name), `Unexpected import ${name} in ${path}`);
      return imports[name];
    },
  }, { filename: path });
  return module.exports;
}

const rewards = loadModule("polar-light/rewards.ts");
const progress = loadModule("polar-light/progress.ts", { "./rewards": rewards }, { TextEncoder });
const copy = loadModule("central-park/copy.ts");
const labels = loadModule("red-moon/copy.ts");
const sources = loadModule("polar-light/sources.ts");
const assetPath = "/games/the-division-2/polar-light-2026/assets/";
const whiteTuskIds = ["demolitionist", "firewall", "gunner", "sharpshooter", "survivalist", "technician"]
  .map(specialization => "white-tusk-" + specialization);
const jsx = (type, props) => ({ type, props });
const noop = () => {};

function createSession() {
  const records = new Map();
  const downloads = [];
  const confirmations = [];
  let downloadBlob;
  const globals = {
    Blob,
    window: {
      localStorage: { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) },
      addEventListener: noop,
      removeEventListener: noop,
      confirm(message) { confirmations.push(message); return true; },
      setTimeout: noop,
    },
    URL: {
      createObjectURL(blob) { downloadBlob = blob; return "blob:polar-light-backup"; },
      revokeObjectURL: noop,
    },
    document: {
      createElement(type) {
        assert.equal(type, "a");
        return { click() { downloads.push({ filename: this.download, blob: downloadBlob }); } };
      },
    },
  };
  return { globals, records, downloads, confirmations };
}

// Run the actual checklist component and its handlers with browser APIs supplied in memory.
function mount(session, language) {
  const slots = [];
  let cursor = 0;
  let dirty = true;
  let effects;
  let tree;
  const react = {
    useState(initial) {
      const index = cursor++;
      const slot = slots[index] ??= { value: typeof initial === "function" ? initial() : initial };
      return [slot.value, update => {
        const value = typeof update === "function" ? update(slot.value) : update;
        if (Object.is(slot.value, value)) return;
        slot.value = value;
        dirty = true;
      }];
    },
    useRef(initial) {
      return slots[cursor++] ??= { current: initial };
    },
    useEffect(callback, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (previous?.deps.length === deps.length && deps.every((dep, i) => Object.is(dep, previous.deps[i]))) return;
      const slot = { deps };
      slots[index] = slot;
      effects.push(() => { previous?.cleanup?.(); slot.cleanup = callback(); });
    },
  };
  const { PolarLightChecklist } = loadModule("polar-light/reward-checklist.tsx", {
    react, "react/jsx-runtime": { Fragment: Symbol("Fragment"), jsx, jsxs: jsx },
    "next/image": { __esModule: true, default: props => jsx("img", props) },
    "../central-park/copy": copy, "../red-moon/copy": labels,
    "../red-moon/red-moon.module.css": {}, "./polar-light.module.css": {},
    "./rewards": rewards, "./sources": sources, "./progress": progress,
  }, session.globals);

  function render(node) {
    if (Array.isArray(node)) return Array.from(node, render);
    if (node === null || typeof node !== "object") return node;
    if (typeof node.type === "function") return render(node.type(node.props));
    return { ...node, children: render(node.props.children) };
  }

  function flush() {
    let renders = 0;
    while (dirty) {
      assert.ok(++renders < 20, "Checklist must settle without an effect loop");
      cursor = 0;
      dirty = false;
      effects = [];
      tree = render(PolarLightChecklist({ language }));
      effects.forEach(run => run());
    }
  }

  function elements(predicate, subtree = tree) {
    const matches = [];
    function visit(node) {
      if (Array.isArray(node)) { node.forEach(visit); return; }
      if (node == null || typeof node !== "object") return;
      if (predicate(node)) matches.push(node);
      visit(node.children);
    }
    visit(subtree);
    return matches;
  }

  function element(predicate, description) {
    const matches = elements(predicate);
    assert.equal(matches.length, 1, `Expected one ${description}`);
    return matches[0];
  }

  const isCheckbox = node => node.type === "input" && node.props.type === "checkbox";
  const checkbox = id => element(node => isCheckbox(node) && node.props.id === `check-${id}`, `checkbox for ${id}`);
  const rewardLabels = labels.getRewardCopy(language);
  const backupLabels = copy.checklistCopy[language];

  function nestedSections(groupId) {
    const group = element(node => node.type === "details" && node.props.id === groupId, `${groupId} group`);
    return elements(node => node.type === "details" && node !== group, group);
  }

  flush();
  return {
    checkbox,
    checkboxText(id) {
      const input = checkbox(id);
      const label = element(node => node.type === "label" && elements(child => child === input, node).length, id);
      function text(node) {
        if (Array.isArray(node)) return node.map(text).join("");
        return typeof node === "string" ? node : node?.children ? text(node.children) : "";
      }
      return text(label);
    },
    preview(title, sectionId) {
      const label = rewardLabels.imageLabel(title);
      const button = element(node => node.type === "button" && node.props["aria-label"] === label, label);
      if (sectionId) {
        const section = element(node => node.type === "details" && node.props.id === sectionId, `${sectionId} section`);
        assert.equal(elements(node => node === button, section).length, 1);
      }
      const [thumbnail] = elements(node => node.type === "img", button);
      button.props.onClick();
      flush();
      const dialog = element(node => node.type === "dialog" && node.props["aria-label"] === title, title);
      const [image] = elements(node => node.type === "img", dialog);
      const links = elements(node => node.type === "a", dialog).map(node => node.props.href);
      dialog.props.onClose();
      flush();
      return { thumbnail: thumbnail.props.src, image: image.props.src, links };
    },
    check(id, checked = true) {
      const input = checkbox(id);
      assert.equal(input.props.disabled, false);
      const target = { checked };
      input.props.onChange({ target, currentTarget: target });
      flush();
    },
    checkboxIds(groupId) {
      const scope = groupId ? element(node => node.props.id === groupId, `${groupId} group`) : tree;
      return elements(isCheckbox, scope).map(node => node.props.id);
    },
    bossSectionIds() {
      const bosses = element(node => node.type === "details" && node.props.id === "bosses", "boss group");
      const sections = nestedSections("bosses");
      assert.equal(elements(node => node.type === "a" && node.props.href?.startsWith("#"), bosses).length, 0);
      for (const section of sections) assert.equal(Boolean(section.props.open), false);
      return sections.map(section => section.props.id);
    },
    sectionIds(groupId) {
      return nestedSections(groupId).map(section => section.props.id);
    },
    assertSectionsClosed(groupId) {
      for (const { props } of nestedSections(groupId)) {
        assert.equal(Boolean(props.open), false, `${props.id} should start closed`);
        assert.ok(!props.name, `${props.id} should open independently`);
      }
    },
    assertSectionCount({ id, title }, checked, total) {
      const section = element(node => node.type === "details" && node.props.id === id, `${id} section`);
      const summaries = elements(node => node.type === "summary", section);
      assert.equal(summaries.length, 1, `Expected one summary for ${id}`);
      assert.equal([section.children].flat()[0], summaries[0], `Expected a direct summary for ${id}`);
      const headings = elements(node => node.type === "h3", summaries[0]);
      assert.equal(headings.length, 1, `Expected one summary heading for ${id}`);
      const [heading] = headings;
      const headingText = title[language];
      assert.ok([heading.children].flat().includes(headingText) ||
        elements(node => node.children === headingText, heading).length === 1, `Expected '${headingText}' for ${id}`);
      const count = rewardLabels.groupCount(checked, total);
      assert.equal(elements(node => node.children === count, heading).length, 1, `Expected '${count}' for ${id}`);
      assert.equal(elements(node => node.children === "⌄" && node.props["aria-hidden"], heading).length, 1);
    },
    filterStatus(value) {
      const input = element(node => node.type === "select", "claim status");
      input.props.onChange({ target: { value } });
      flush();
    },
    filterCategory(key, count) {
      const name = rewards.categories[key][language];
      const button = element(node => node.type === "button" && node.props["aria-controls"] === "reward-results" &&
        elements(child => child.children === name, node).length === 1, name);
      assert.equal(elements(node => node.type === "small", button)[0].children.join(""), count);
      button.props.onClick();
      flush();
    },
    search(value) {
      const input = element(node => node.type === "input" && node.props.type === "search", "reward search");
      input.props.onChange({ target: { value } });
      flush();
    },
    apparelCount() {
      const label = rewardLabels.progressLabel(rewardLabels.stats.apparel.title);
      const bar = element(node => node.type === "progress" && node.props["aria-label"] === label, "apparel progress bar");
      assert.equal(bar.props.max, 42);
      return bar.props.value;
    },
    exportBackup() {
      element(node => node.type === "button" && node.props.children === backupLabels.export, "backup download button").props.onClick();
      flush();
    },
    async importBackup(raw) {
      const input = element(node => node.type === "input" && node.props.type === "file", "backup file input");
      const target = { value: "backup.json", files: [{ size: Buffer.byteLength(raw), text: async () => raw }] };
      input.props.onChange({ target, currentTarget: target });
      await setImmediate();
      flush();
    },
  };
}

test("Polar Light keeps old checks and apparel totals when naming items and moving a backup between languages", async () => {
  const legacy = { eventId: "polar-light-2026", version: 1, checked: ["login-mask", "frosty-krampus"], apparel: 3 };
  const apparel = "apparel-calor-gloves";
  const updated = { ...legacy, checked: [...legacy.checked, apparel, ...whiteTuskIds] };
  const storageKey = "division2-polar-light-2026-local-v1";
  const source = createSession();
  source.records.set(storageKey, JSON.stringify(legacy));

  const korean = mount(source, "ko");
  const checkboxIds = korean.checkboxIds();
  const apparelIds = korean.checkboxIds("apparel");
  assert.equal(checkboxIds.length, 105);
  assert.equal(new Set(checkboxIds).size, 105);
  assert.equal(apparelIds.length, 43);
  const expectedApparelIds = Array.from(rewards.apparelSections.flatMap(section => section.items), item => `check-${item.id}`);
  assert.deepEqual(apparelIds, ["check-apparel-trophy", ...expectedApparelIds]);
  assert.ok(apparelIds.includes(`check-${apparel}`));
  for (const id of legacy.checked) assert.equal(korean.checkbox(id).props.checked, true, id);
  assert.equal(korean.checkbox(apparel).props.checked, false);
  assert.equal(korean.apparelCount(), 3);
  korean.check(apparel);
  assert.equal(korean.checkbox(apparel).props.checked, true);
  assert.equal(korean.apparelCount(), 3);
  korean.filterCategory("whiteTusk", "0/6");
  assert.deepEqual(korean.checkboxIds(), whiteTuskIds.map(id => `check-${id}`));
  for (const id of whiteTuskIds) korean.check(id);
  korean.filterCategory("whiteTusk", "6/6");
  assert.deepEqual(JSON.parse(source.records.get(storageKey)), updated);

  const english = mount(source, "en");
  assert.deepEqual(english.checkboxIds(), checkboxIds);
  for (const id of updated.checked) assert.equal(english.checkbox(id).props.checked, true, id);
  assert.equal(english.apparelCount(), 3);
  english.exportBackup();
  assert.equal(source.downloads.length, 1);
  const { filename, blob } = source.downloads[0];
  assert.equal(filename, "polar-light-2026-checklist-backup.json");
  const raw = await blob.text();
  assert.deepEqual(JSON.parse(raw), updated);

  const destination = createSession();
  const freshEnglish = mount(destination, "en");
  assert.equal(freshEnglish.checkbox(apparel).props.checked, false);
  await freshEnglish.importBackup(JSON.stringify(legacy));
  for (const id of legacy.checked) assert.equal(freshEnglish.checkbox(id).props.checked, true, id);
  assert.equal(freshEnglish.apparelCount(), 3);
  for (const id of whiteTuskIds) assert.equal(freshEnglish.checkbox(id).props.checked, false, id);
  await freshEnglish.importBackup(raw);
  assert.equal(destination.confirmations.length, 2);
  const restoredKorean = mount(destination, "ko");
  for (const id of updated.checked) assert.equal(restoredKorean.checkbox(id).props.checked, true, id);
  assert.equal(restoredKorean.apparelCount(), 3);
});

test("apparel finishes show just the name but keep separate labels, search and progress", () => {
  const finishes = [
    ["calor", "칼로르", "Calor"], ["antifreeze", "안티프리즈", "Antifreeze"],
    ["nightfighter", "나이트파이터", "Nightfighter"], ["lowlight", "로라이트", "Lowlight"], ["jokull", "요쿨", "Jökull"],
  ];
  const session = createSession();
  for (const language of ["ko", "en"]) {
    const page = mount(session, language);
    assert.deepEqual(page.checkboxIds("gear-dyes"), finishes.map(([slug]) => `check-apparel-dye-${slug}`));
    for (const [slug, ko, en] of finishes) {
      for (const [type, label] of [["skin", language === "ko" ? ko + " 무기 스킨" : en + " Weapon Skin"],
        ["dye", language === "ko" ? ko + " 장비 염색" : en + " Gear Dye"]]) {
        const id = `apparel-${type}-${slug}`;
        assert.equal(page.checkboxText(id), language === "ko" ? ko + en : en);
        assert.equal(page.checkbox(id).props["aria-label"], label);
        if (type === "dye") {
          const file = assetPath + `collection/${slug}-dye.webp`;
          assert.deepEqual(page.preview(label), { thumbnail: file, image: file, links: [] });
        }
      }
    }
    assert.equal(page.checkbox("apparel-skin-jokull").props.checked, language === "en");
    assert.equal(page.checkbox("apparel-dye-jokull").props.checked, false);
    if (language === "ko") page.check("apparel-skin-jokull");
    assert.equal(page.apparelCount(), 1);
    page.search(language === "ko" ? "요쿨 무기 스킨" : "Jokull Weapon Skin");
    assert.deepEqual(page.checkboxIds(), ["check-apparel-skin-jokull"]);
    page.search(language === "ko" ? "요쿨 장비 염색" : "Jokull Gear Dye");
    assert.deepEqual(page.checkboxIds(), ["check-apparel-dye-jokull"]);
  }
});

test("the six White Tusk weapon skins are independent sections with separate previews and checks", () => {
  const group = rewards.groups.find(group => group.id === "white-tusk");
  for (const [language, query] of [["ko", "White Tusk"], ["en", "화이트 터스크"]]) {
    const page = mount(createSession(), language);
    page.filterCategory("whiteTusk", "0/6");
    assert.deepEqual(page.sectionIds(group.id), whiteTuskIds);
    page.assertSectionsClosed(group.id);
    page.search(query);
    assert.deepEqual(page.checkboxIds(), whiteTuskIds.map(id => `check-${id}`));
    assert.deepEqual(page.sectionIds(group.id), whiteTuskIds);
    for (const id of whiteTuskIds) {
      const item = group.items.find(item => item.id === id);
      assert.deepEqual(page.checkboxIds(id), [`check-${id}`]);
      page.assertSectionCount({ id, title: item.name }, 0, 1);
      const preview = page.preview(item.name[language], id);
      assert.equal(preview.thumbnail, assetPath + item.picture.file, id);
      assert.equal(preview.image, preview.thumbnail, id);
      assert.ok(item.picture.path, id);
      assert.ok(preview.links.includes(`https://shd.gg/d2/skins/${item.picture.path}`), id);
    }
    const [first] = group.items;
    page.check(first.id);
    for (const { id, name } of group.items) page.assertSectionCount({ id, title: name }, Number(id === first.id), 1);
    page.filterStatus("checked");
    assert.deepEqual(page.sectionIds(group.id), [first.id]);
    assert.deepEqual(page.checkboxIds(group.id), [`check-${first.id}`]);
    page.filterStatus("unchecked");
    assert.deepEqual(page.sectionIds(group.id), whiteTuskIds.slice(1));
    page.filterStatus("all");
    const second = group.items[1];
    page.search(second.name[language]);
    assert.deepEqual(page.sectionIds(group.id), [second.id]);
    assert.deepEqual(page.checkboxIds(group.id), [`check-${second.id}`]);
  }
});

test("the completion trophy stays in apparel without changing the cache collection count", () => {
  const session = createSession();
  const korean = mount(session, "ko");
  korean.check("apparel-calor-gloves");
  korean.search("의류 수집 완료 보상");
  assert.deepEqual(korean.checkboxIds("apparel"), ["check-apparel-trophy"]);
  assert.deepEqual(korean.sectionIds("apparel"), ["apparel-completion"]);
  korean.check("apparel-trophy");
  assert.equal(korean.apparelCount(), 1);
  const english = mount(session, "en");
  assert.equal(english.checkbox("apparel-trophy").props.checked, true);
  assert.equal(english.apparelCount(), 1);
  english.filterStatus("unchecked");
  assert.equal(english.checkboxIds("apparel").length, 41);
  assert.equal(english.checkboxIds("apparel").includes("check-apparel-trophy"), false);
  english.filterStatus("checked");
  assert.deepEqual(english.checkboxIds("apparel"), ["check-apparel-trophy", "check-apparel-calor-gloves"]);
});

test("apparel sections and the completion reward start closed and keep their own counts", () => {
  const completion = { id: "apparel-completion", title: rewards.apparelCompletion.name };
  const sectionIds = [completion.id, "apparel-calor", "apparel-antifreeze", "apparel-nightfighter", "apparel-lowlight",
    "apparel-snow-carnival", "apparel-masks", "weapon-skins", "gear-dyes"];
  const [calor] = rewards.apparelSections;
  const glove = calor.items.find(item => item.id === "apparel-calor-gloves");
  for (const language of ["ko", "en"]) {
    const page = mount(createSession(), language);
    assert.deepEqual(page.sectionIds("apparel"), sectionIds);
    page.assertSectionsClosed("apparel");
    assert.deepEqual(page.checkboxIds(completion.id), ["check-apparel-trophy"]);
    page.assertSectionCount(completion, 0, 1);
    const { name, picture } = rewards.apparelCompletion;
    const preview = page.preview(name[language], completion.id);
    assert.deepEqual(preview, {
      thumbnail: assetPath + picture.file, image: assetPath + picture.file,
      links: [`https://shd.gg/d2/skins/${picture.path}`],
    });
    for (const section of rewards.apparelSections) {
      assert.deepEqual(page.checkboxIds(section.id), Array.from(section.items, item => `check-${item.id}`));
      page.assertSectionCount(section, 0, section.items.length);
    }

    page.filterCategory("apparel", "0/43");
    assert.equal(page.checkboxIds().length, 43);
    assert.deepEqual(page.sectionIds("apparel"), sectionIds);
    page.check(glove.id);
    page.assertSectionCount(calor, 1, calor.items.length);

    page.filterStatus("checked");
    assert.deepEqual(page.sectionIds("apparel"), [calor.id]);
    assert.deepEqual(page.checkboxIds("apparel"), [`check-${glove.id}`]);
    page.assertSectionCount(calor, 1, calor.items.length);

    page.filterStatus("all");
    page.search(glove.name[language]);
    assert.deepEqual(page.sectionIds("apparel"), [calor.id]);
    assert.deepEqual(page.checkboxIds("apparel"), [`check-${glove.id}`]);
    page.assertSectionCount(calor, 1, calor.items.length);

    page.search(rewards.apparelCompletion.tag[language]);
    assert.deepEqual(page.sectionIds("apparel"), [completion.id]);
    assert.deepEqual(page.checkboxIds(completion.id), ["check-apparel-trophy"]);
    page.check(rewards.apparelCompletion.id);
    page.assertSectionCount(completion, 1, 1);
    assert.equal(page.apparelCount(), 1);
    page.filterStatus("unchecked");
    assert.deepEqual(page.checkboxIds(), []);
    page.filterStatus("checked");
    assert.deepEqual(page.sectionIds("apparel"), [completion.id]);
    page.assertSectionCount(completion, 1, 1);
  }
});

test("Polar Light groups rewards by boss and keeps existing checks across languages and backup restore", async () => {
  const source = createSession();
  const storageKey = "division2-polar-light-2026-local-v1";
  const legacy = { eventId: "polar-light-2026", version: 1, checked: ["drifa-mask", "armor-brand", "skill-set"], apparel: 0 };
  source.records.set(storageKey, JSON.stringify(legacy));
  const expectedGroups = {
    drifa: ["drifa-mask", "weapon-set", "weapon-brand", "unleashed-drone", "unleashed-patch"],
    jokull: ["jokull-patch", "armor-set", "armor-brand"],
    coldblooded: ["hunter-mask", "skill-set", "skill-brand", "coldblooded-patch"],
  };

  function assertBossRewards(page, headgearName, checked) {
    assert.deepEqual(page.bossSectionIds(), Object.keys(expectedGroups));
    assert.equal(page.checkboxIds("bosses").length, 12);
    for (const [groupId, ids] of Object.entries(expectedGroups)) {
      assert.deepEqual(page.checkboxIds(groupId).sort(), ids.map(id => `check-${id}`).sort());
      for (const id of ids) assert.equal(page.checkbox(id).props.checked, checked.includes(id), id);
      const boss = rewards.bossSections.find(section => section.id === groupId);
      page.assertSectionCount(boss, ids.filter(id => checked.includes(id)).length, ids.length);
    }
    assert.ok(page.checkbox("drifa-mask").props["aria-label"].includes(headgearName));
  }

  function assertSchematicPreviews(page, language) {
    const items = rewards.groups.flatMap(group => group.items);
    for (const attribute of ["weapon", "armor", "skill"]) {
      for (const [kind, file] of [["set", "gear-set-schematic.svg"], ["brand", "brand-set-schematic.svg"]]) {
        const item = items.find(item => item.id === `${attribute}-${kind}`);
        const url = `/games/the-division-2/polar-light-2026/assets/${file}`;
        assert.deepEqual(page.preview(item.name[language]), {
          thumbnail: url, image: url, links: ["https://i.imgur.com/IHSHTrC.png"],
        }, item.id);
      }
    }
  }

  const korean = mount(source, "ko");
  assertSchematicPreviews(korean, "ko");
  assertBossRewards(korean, "드리파 언리시드 헤드기어", legacy.checked);
  korean.check("weapon-set");
  assert.equal(korean.checkbox("weapon-brand").props.checked, false);
  korean.check("coldblooded-patch");
  assert.equal(korean.checkbox("hunter-mask").props.checked, false);
  const updated = { ...legacy, checked: [...legacy.checked, "weapon-set", "coldblooded-patch"] };
  assertBossRewards(korean, "드리파 언리시드 헤드기어", updated.checked);
  assert.deepEqual(JSON.parse(source.records.get(storageKey)), updated);

  const english = mount(source, "en");
  assertSchematicPreviews(english, "en");
  assertBossRewards(english, "Drífa Unleashed Headgear", updated.checked);
  english.exportBackup();
  assert.equal(source.downloads.length, 1);
  const raw = await source.downloads[0].blob.text();
  assert.deepEqual(JSON.parse(raw), updated);

  const destination = createSession();
  await mount(destination, "en").importBackup(raw);
  assert.equal(destination.confirmations.length, 1);
  assertBossRewards(mount(destination, "ko"), "드리파 언리시드 헤드기어", updated.checked);
});

test("mask and patch previews display the matching images in both languages", () => {
  for (const language of ["ko", "en"]) {
    const page = mount(createSession(), language);
    for (const item of rewards.groups.flatMap(group => group.items)) {
      const picture = item.picture;
      if (!picture?.path?.startsWith("masks/")) continue;
      const preview = page.preview(item.name[language]);
      assert.equal(preview.thumbnail, "/games/the-division-2/polar-light-2026/assets/" + picture.file);
      assert.equal(preview.image, preview.thumbnail);
      assert.ok(preview.links.includes("https://shd.gg/d2/viewer?item=skin:" + picture.path));
      assert.ok(preview.links.includes("https://shd.gg/d2/skins/" + picture.path));
      assert.equal(page.checkbox(item.id).props.checked, false);
    }
    assert.deepEqual(page.preview(language === "ko" ? "요쿨" : "Jökull Arm Patch").links, []);
    const patch = page.preview(language === "ko" ? "냉혈한 휘장" : "Coldblooded");
    assert.equal(patch.thumbnail, assetPath + "coldblooded-patch.webp");
    assert.equal(patch.image, patch.thumbnail);
    assert.deepEqual(patch.links, [sources.sources.coldbloodedPatch]);
  }
});

test("Polar Light shows only matching bosses inside the boss group while searching", () => {
  const page = mount(createSession(), "ko");
  const allBosses = ["drifa", "jokull", "coldblooded"];
  assert.deepEqual(page.bossSectionIds(), allBosses);

  page.search("jokull");
  assert.deepEqual(page.bossSectionIds(), ["jokull"]);
  assert.deepEqual(page.checkboxIds("bosses").sort(), ["check-armor-brand", "check-armor-set", "check-jokull-patch"]);

  page.search("드리파");
  assert.deepEqual(page.bossSectionIds(), ["drifa"]);
  assert.equal(page.checkboxIds("bosses").length, 5);

  page.search("");
  assert.deepEqual(page.bossSectionIds(), allBosses);
  assert.equal(page.checkboxIds("bosses").length, 12);

  page.check("armor-set");
  page.filterStatus("checked");
  assert.deepEqual(page.bossSectionIds(), ["jokull"]);
  assert.deepEqual(page.checkboxIds("bosses"), ["check-armor-set"]);
  page.filterStatus("unchecked");
  assert.deepEqual(page.bossSectionIds(), allBosses);
  assert.equal(page.checkboxIds("bosses").length, 11);
});

test("Polar Light restores automatic and manual ownership without turning either into the other", async () => {
  const source = createSession();
  const korean = mount(source, "ko");
  const automatic = [["treasury-steel", "owned-steel"], ["blizzard", "owned-blizzard"]];
  const manual = "owned-stack";
  const linkedReward = "donate-20";

  korean.check(linkedReward);
  assert.equal(korean.checkbox(manual).props.checked, true);
  assert.equal(korean.checkbox(manual).props.disabled, true);
  korean.check(linkedReward, false);
  assert.equal(korean.checkbox(manual).props.checked, false);

  korean.check(manual);
  assert.equal(korean.checkbox(linkedReward).props.checked, false);
  assert.equal(korean.checkbox(manual).props.disabled, false);
  korean.check(linkedReward);
  for (const [reward] of automatic) korean.check(reward);

  function assertOwnership(page) {
    for (const [reward, owned] of automatic) {
      assert.equal(page.checkbox(reward).props.checked, true, reward);
      assert.equal(page.checkbox(owned).props.checked, true, owned);
      assert.equal(page.checkbox(owned).props.disabled, true, owned);
    }
    assert.equal(page.checkbox(linkedReward).props.checked, true);
    assert.equal(page.checkbox(manual).props.checked, true);
  }

  assertOwnership(korean);
  assertOwnership(mount(source, "ko"));
  const english = mount(source, "en");
  assertOwnership(english);
  english.exportBackup();
  assert.equal(source.downloads.length, 1);
  const raw = await source.downloads[0].blob.text();
  const savedIds = [manual, linkedReward, ...automatic.map(([reward]) => reward)];
  assert.deepEqual(JSON.parse(raw).checked.sort(), savedIds.sort());

  const destination = createSession();
  await mount(destination, "en").importBackup(raw);
  assert.equal(destination.confirmations.length, 1);
  const restored = mount(destination, "ko");
  assertOwnership(restored);
  for (const [reward, owned] of automatic) {
    restored.check(reward, false);
    assert.equal(restored.checkbox(owned).props.checked, false, owned);
    assert.equal(restored.checkbox(owned).props.disabled, false, owned);
  }
  restored.check(linkedReward, false);
  assert.equal(restored.checkbox(manual).props.checked, true);
  assert.equal(restored.checkbox(manual).props.disabled, false);
});
