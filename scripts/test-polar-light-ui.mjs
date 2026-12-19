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
const santaIds = ["santa-hat", "santa-beard", "santa-jacket", "santa-pants", "santa-boots"];
const exoticIds = ["treasury-ravenous", "treasury-steel", "treasury-vindicator", "treasury-prima"];
const bountyRewardSections = {
  santa: santaIds,
  "white-tusk": whiteTuskIds,
  "treasury-patch": ["drifa-patch", "treasury-coldblooded-patch", "krampus-patch"],
  "treasury-drone": ["unleashed-drone"],
};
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

  function element(predicate, description, subtree = tree) {
    const matches = elements(predicate, subtree);
    assert.equal(matches.length, 1, `Expected one ${description}`);
    return matches[0];
  }

  const isCheckbox = node => node.type === "input" && node.props.type === "checkbox";
  const checkbox = id => element(node => isCheckbox(node) && node.props.id === `check-${id}`, `checkbox for ${id}`);
  const rewardLabels = labels.getRewardCopy(language);
  const backupLabels = copy.checklistCopy[language];

  function nestedSections(groupId) {
    const group = element(node => node.type === "details" && node.props.id === groupId, `${groupId} group`);
    function sections(node) {
      if (Array.isArray(node)) return node.flatMap(sections);
      if (node?.type === "details") return [node];
      return node?.children ? sections(node.children) : [];
    }
    return sections(group.children);
  }

  function progressCount(stat, total) {
    const label = rewardLabels.progressLabel(rewardLabels.stats[stat].title);
    const bar = element(node => node.type === "progress" && node.props["aria-label"] === label, `${stat} progress bar`);
    if (total !== undefined) assert.equal(bar.props.max, total);
    return bar.props.value;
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
      const scope = () => sectionId
        ? element(node => node.type === "details" && node.props.id === sectionId, `${sectionId} section`)
        : tree;
      const button = element(node => node.type === "button" && node.props["aria-label"] === label, label, scope());
      const [thumbnail] = elements(node => node.type === "img", button);
      button.props.onClick();
      flush();
      const dialog = element(node => node.type === "dialog" && node.props["aria-label"] === title, title, scope());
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
    assertGroupText(groupId, text) {
      const group = element(node => node.props.id === groupId, `${groupId} group`);
      assert.ok(elements(node => [node.children].flat().some(child =>
        typeof child === "string" && child.includes(text)), group).length, `Expected '${text}' for ${groupId}`);
    },
    assertGroupLink(groupId, href, label) {
      const group = element(node => node.props.id === groupId, `${groupId} group`);
      const links = elements(node => node.type === "a" && node.props.href === href, group);
      assert.equal(links.length, 1, `Expected one link to ${href} in ${groupId}`);
      assert.match(links[0].props.rel, /\bnoopener\b/);
      assert.ok([links[0].children].flat().some(text => typeof text === "string" && text.includes(label)));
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
    assertSectionCount({ id, title }, checked, total, headingTag = "h3") {
      const section = element(node => node.type === "details" && node.props.id === id, `${id} section`);
      const summaries = [section.children].flat().filter(node => node?.type === "summary");
      assert.equal(summaries.length, 1, `Expected one summary for ${id}`);
      assert.equal([section.children].flat()[0], summaries[0], `Expected a direct summary for ${id}`);
      const headings = elements(node => node.type === headingTag, summaries[0]);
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
    progressCount,
    apparelCount() {
      return progressCount("apparel", 42);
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
  const legacy = { eventId: "polar-light-2026", version: 1, checked: ["login-mask", "frosty-krampus", "white-tusk-technician"], apparel: 3 };
  const apparel = "apparel-calor-gloves";
  const newChecks = [...whiteTuskIds.slice(0, -1), ...santaIds, "drifa-patch", "unleashed-drone"];
  const updated = { ...legacy, checked: [...legacy.checked, apparel, ...newChecks] };
  const storageKey = "division2-polar-light-2026-local-v1";
  const source = createSession();
  source.records.set(storageKey, JSON.stringify(legacy));

  const korean = mount(source, "ko");
  const checkboxIds = korean.checkboxIds();
  const apparelIds = korean.checkboxIds("apparel");
  assert.equal(checkboxIds.length, 108);
  assert.equal(new Set(checkboxIds).size, 108);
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
  korean.filterCategory("bounty", "1/22");
  assert.equal(korean.checkboxIds().length, 22);
  for (const id of newChecks) korean.check(id);
  korean.filterCategory("bounty", "13/22");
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
  for (const id of newChecks) assert.equal(freshEnglish.checkbox(id).props.checked, false, id);
  await freshEnglish.importBackup(raw);
  assert.equal(destination.confirmations.length, 2);
  const restoredKorean = mount(destination, "ko");
  for (const id of updated.checked) assert.equal(restoredKorean.checkbox(id).props.checked, true, id);
  assert.equal(restoredKorean.apparelCount(), 3);
});

test("free login rewards and Twitch Drops share one group with separate progress", () => {
  const loginIds = ["login-mask", "login-survive-fest-expedition"];
  const dropIds = ["twitch-polar-1", "twitch-legacy", "twitch-polar-2", "twitch-exotic", "twitch-weapon"];
  const projectIds = ["holiday-1", "holiday-2", "holiday-3", "holiday-4", "holiday-5"];
  const checkboxIds = ids => ids.map(id => "check-" + id);
  const groupId = "login-drops";
  for (const language of ["ko", "en"]) {
    const page = mount(createSession(), language);
    const [login, drops] = rewards.loginDropSections;
    assert.deepEqual(page.checkboxIds().slice(0, 12), checkboxIds([...projectIds, ...loginIds, ...dropIds]));
    page.filterCategory(groupId, "0/7");
    assert.deepEqual(page.sectionIds(groupId), ["login", "drops"]);
    page.assertSectionsClosed(groupId);
    assert.deepEqual(page.checkboxIds("login"), checkboxIds(loginIds));
    assert.deepEqual(page.checkboxIds("drops"), checkboxIds(dropIds));
    page.assertSectionCount(login, 0, 2);
    page.assertSectionCount(drops, 0, 5);
    page.assertGroupLink("drops", "https://www.twitch.tv/drops/inventory", copy.checklistCopy[language].inventory);

    page.check("login-survive-fest-expedition");
    page.filterCategory(groupId, "1/7");
    page.assertSectionCount(login, 1, 2);
    page.assertSectionCount(drops, 0, 5);
    assert.equal(page.progressCount("reward", 52), 0);

    page.check("login-mask");
    page.check("twitch-polar-1");
    page.filterCategory(groupId, "3/7");
    page.assertSectionCount(login, 2, 2);
    page.assertSectionCount(drops, 1, 5);
    assert.equal(page.progressCount("reward", 52), 2);

    for (const query of ["트위치", "Twitch"]) {
      page.search(query);
      assert.deepEqual(page.sectionIds(groupId), ["drops"]);
      assert.deepEqual(page.checkboxIds(groupId), checkboxIds(dropIds));
      page.assertSectionCount(drops, 1, 5);
    }
  }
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
  const group = rewards.groups.find(group => group.id === "bounty");
  const skins = whiteTuskIds.map(id => group.items.find(item => item.id === id));
  for (const [language, query] of [["ko", "White Tusk"], ["en", "화이트 터스크"]]) {
    const page = mount(createSession(), language);
    page.filterCategory("bounty", "0/22");
    assert.deepEqual(page.sectionIds("white-tusk"), whiteTuskIds);
    page.assertSectionsClosed("white-tusk");
    assert.deepEqual(page.checkboxIds("white-tusk"), whiteTuskIds.map(id => `check-${id}`));
    page.search(query);
    assert.deepEqual(page.checkboxIds(), whiteTuskIds.map(id => `check-${id}`));
    assert.deepEqual(page.sectionIds("white-tusk"), whiteTuskIds);
    page.assertGroupText("white-tusk-demolitionist", "White Tusk Demolitionist");
    page.assertGroupText("white-tusk-technician", "White Tusk Technician");
    page.assertGroupLink("white-tusk-survivalist", sources.sources.whiteTuskBow,
      language === "ko" ? "화이트 터스크 활 스킨 획득 제보" : "White Tusk bow skin report");
    if (language === "ko") {
      page.assertGroupText("white-tusk-demolitionist", "유탄발사기 스킨");
      page.assertGroupText("white-tusk-technician", "미사일 발사기 스킨");
      page.assertGroupText("white-tusk-technician", "P-017 발사기");
      for (const id of ["white-tusk-demolitionist", "white-tusk-technician"]) {
        page.assertGroupText(id, "획득명");
      }
    }
    for (const item of skins) {
      const { id } = item;
      assert.deepEqual(page.checkboxIds(id), [`check-${id}`]);
      page.assertSectionCount({ id, title: item.name }, 0, 1, "h4");
      const preview = page.preview(item.name[language], id);
      assert.equal(preview.thumbnail, assetPath + item.picture.file, id);
      assert.equal(preview.image, preview.thumbnail, id);
      assert.ok(item.picture.path, id);
      assert.ok(preview.links.includes(`https://shd.gg/d2/skins/${item.picture.path}`), id);
    }
    const [first, second] = skins;
    page.check(first.id);
    for (const { id, name } of skins) page.assertSectionCount({ id, title: name }, Number(id === first.id), 1, "h4");
    page.filterStatus("checked");
    assert.deepEqual(page.sectionIds("white-tusk"), [first.id]);
    assert.deepEqual(page.checkboxIds(group.id), [`check-${first.id}`]);
    page.filterStatus("unchecked");
    assert.deepEqual(page.sectionIds("white-tusk"), whiteTuskIds.slice(1));
    page.filterStatus("all");
    page.search(second.name[language]);
    assert.deepEqual(page.sectionIds("white-tusk"), [second.id]);
    assert.deepEqual(page.checkboxIds(group.id), [`check-${second.id}`]);
  }
});

test("the bounty patch and Coldblooded boss patch update each other across languages", () => {
  const session = createSession();
  const bounty = "treasury-coldblooded-patch";
  const boss = "coldblooded-patch";
  const section = rewards.bountySections.find(entry => entry.id === "treasury-patch");
  const page = mount(session, "ko");
  page.assertGroupText(section.id, "냉혈한");
  for (const id of [section.id, "coldblooded"]) {
    page.assertGroupText(id, "전체 보상에는 한 번만 집계돼요");
    page.assertGroupText(id, "인게임 화면을 참고해 보정한 휘장 이미지");
  }
  assert.equal(page.preview("냉혈한", section.id).image, assetPath + "coldblooded-patch.webp");
  page.check(bounty);
  assert.equal(page.checkbox(boss).props.checked, true);
  page.assertSectionCount(section, 1, 3);
  assert.equal(page.progressCount("reward", 52), 1);
  page.filterCategory("all", "1/107");
  const en = mount(session, "en");
  for (const id of [section.id, "coldblooded"]) en.assertGroupText(id, "once overall");
  for (const id of [bounty, boss]) assert.equal(en.checkbox(id).props.checked, true);
  en.check(boss, false);
  assert.equal(en.checkbox(bounty).props.checked, false);
  en.assertSectionCount(section, 0, 3);
  assert.equal(en.progressCount("reward", 52), 0);
});

test("the Krampus bounty patch has its own image and check apart from the apparel mask", () => {
  const patch = "krampus-patch";
  const mask = "frosty-krampus";
  const section = rewards.bountySections.find(entry => entry.id === "treasury-patch");
  const url = assetPath + "krampus-patch.webp";
  for (const [language, title] of [["ko", "크람푸스"], ["en", "Krampus Arm Patch"]]) {
    const page = mount(createSession(), language);
    page.filterCategory("bounty", "0/22");
    for (const query of ["크람푸스", "Krampus"]) {
      page.search(query);
      assert.deepEqual(page.checkboxIds(), ["check-krampus-patch"]);
      assert.deepEqual(page.checkboxIds(section.id), ["check-krampus-patch"]);
    }
    assert.deepEqual(page.preview(title, section.id), { thumbnail: url, image: url, links: [] });
    assert.equal(page.checkbox(patch).props.checked, false);
    page.check(patch);
    page.assertSectionCount(section, 1, 3);
    assert.equal(page.progressCount("reward", 52), 1);
    assert.equal(page.apparelCount(), 0);

    page.filterCategory("apparel", "0/43");
    for (const query of ["크람푸스", "Krampus"]) {
      page.search(query);
      assert.deepEqual(page.checkboxIds(), ["check-frosty-krampus"]);
    }
    assert.equal(page.checkbox(mask).props.checked, false);
    page.check(mask);
    assert.equal(page.apparelCount(), 1);

    page.filterCategory("all", "2/107");
    assert.equal(page.checkbox(patch).props.checked, true);
    assert.equal(page.checkbox(mask).props.checked, true);
    page.check(patch, false);
    assert.equal(page.checkbox(mask).props.checked, true);
    assert.equal(page.progressCount("reward", 52), 1);
    assert.equal(page.apparelCount(), 1);
  }
});

test("bounties place the four reward sections before the exotic weapons and keep projects separate", () => {
  const cosmetics = rewards.groups.find(group => group.id === "bounty");
  const cosmeticIds = Object.values(bountyRewardSections).flat();
  const bountyIds = ["bounty-1", "bounty-2", "bounty-3"];
  const projectIds = ["holiday-1", "holiday-2", "holiday-3", "holiday-4", "holiday-5"];
  const checkboxIds = ids => ids.map(id => "check-" + id);
  const section = id => rewards.bountySections.find(entry => entry.id === id);
  for (const language of ["ko", "en"]) {
    const page = mount(createSession(), language);
    page.filterCategory("bounty", "0/22");
    assert.deepEqual(page.checkboxIds(), checkboxIds([...bountyIds, ...cosmeticIds, ...exoticIds]));
    assert.deepEqual(page.sectionIds(cosmetics.id), ["bounties", ...Object.keys(bountyRewardSections), "treasury"]);
    page.assertSectionsClosed(cosmetics.id);
    for (const [id, ids] of Object.entries(bountyRewardSections)) {
      assert.deepEqual(page.checkboxIds(id), checkboxIds(ids));
      page.assertSectionCount(section(id), 0, ids.length);
    }

    for (const id of santaIds) {
      const item = cosmetics.items.find(item => item.id === id);
      const url = assetPath + id + ".webp";
      assert.deepEqual(page.preview(item.name[language], "santa"), { thumbnail: url, image: url, links: [] }, id);
      assert.equal(page.checkbox(id).props.checked, false, id);
    }
    const patch = cosmetics.items.find(item => item.id === "drifa-patch");
    const patchUrl = assetPath + "drifa-patch.webp";
    assert.deepEqual(page.preview(patch.name[language], "treasury-patch"), {
      thumbnail: patchUrl, image: patchUrl, links: [],
    });

    page.check("bounty-1");
    page.check("santa-hat");
    page.assertGroupText("treasury-drone", language === "ko" ? "마지막 방의 보물 상자" : "final room of Cold Cash");
    page.check("unleashed-drone");
    assert.equal(page.progressCount("bounty", 3), 1);
    assert.equal(page.progressCount("reward", 52), 2);
    assert.equal(page.progressCount("owned"), 0);
    page.assertSectionCount(section("santa"), 1, 5);
    page.assertSectionCount(section("treasury-drone"), 1, 1);
    page.filterCategory("bounty", "3/22");
    page.filterStatus("checked");
    assert.deepEqual(page.sectionIds(cosmetics.id), ["bounties", "santa", "treasury-drone"]);
    assert.deepEqual(page.checkboxIds(), checkboxIds(["bounty-1", "santa-hat", "unleashed-drone"]));
    page.filterStatus("unchecked");
    assert.deepEqual(page.checkboxIds("santa"), checkboxIds(santaIds.slice(1)));
    assert.deepEqual(page.sectionIds(cosmetics.id), ["bounties", "santa", "white-tusk", "treasury-patch", "treasury"]);
    page.filterStatus("all");

    const otherLanguage = language === "ko" ? "en" : "ko";
    for (const [sectionId, id] of [["santa", "santa-boots"], ["treasury-drone", "unleashed-drone"]]) {
      const item = cosmetics.items.find(item => item.id === id);
      page.search(item.name[otherLanguage]);
      assert.deepEqual(page.checkboxIds(), checkboxIds([id]));
      assert.deepEqual(page.checkboxIds(sectionId), checkboxIds([id]));
      page.assertGroupText(sectionId, item.name[language]);
    }
    page.search("");
    page.filterCategory("projects", "0/5");
    assert.deepEqual(page.checkboxIds(), checkboxIds(projectIds));
    page.check("holiday-1");
    page.filterCategory("projects", "1/5");
    page.filterCategory("bounty", "3/22");
    assert.equal(page.apparelCount(), 0);
  }
});

test("the completion trophy stays in apparel without changing the cache collection count", () => {
  const session = createSession();
  const korean = mount(session, "ko");
  korean.assertGroupText("apparel", "42종을 모두 모으면 백팩 장식 ‘드리파’를 받아요");
  korean.assertGroupText("apparel-completion", "42종을 모두 모으면");
  korean.check("apparel-calor-gloves");
  korean.search("의류 수집 완료 보상");
  assert.deepEqual(korean.checkboxIds("apparel"), ["check-apparel-trophy"]);
  assert.deepEqual(korean.sectionIds("apparel"), ["apparel-completion"]);
  korean.assertGroupText("apparel-completion", "백팩 장식");
  korean.assertGroupText("apparel-completion", "드리파");
  korean.check("apparel-trophy");
  assert.equal(korean.apparelCount(), 1);
  const english = mount(session, "en");
  assert.equal(english.checkbox("apparel-trophy").props.checked, true);
  english.assertGroupText("apparel-completion", "Collect all 42 Polar Light Apparel Cache items");
  assert.equal(english.apparelCount(), 1);
  english.filterStatus("unchecked");
  assert.equal(english.checkboxIds("apparel").length, 41);
  assert.equal(english.checkboxIds("apparel").includes("check-apparel-trophy"), false);
  english.filterStatus("checked");
  assert.deepEqual(english.checkboxIds("apparel"), ["check-apparel-trophy", "check-apparel-calor-gloves"]);
});

test("one key donation group contains personal and community rewards with independent counts", () => {
  for (const language of ["ko", "en"]) {
    const page = mount(createSession(), language);
    const [personal, community] = rewards.donationSections;
    page.filterCategory("donation", "0/13");
    page.assertGroupText("donation", language === "ko" ? "열쇠 기부 보상" : "Key donation rewards");
    assert.deepEqual(page.sectionIds("donation"), ["personal", "community"]);
    page.assertSectionsClosed("donation");
    page.check("donate-20");
    page.assertSectionCount(personal, 1, 10);
    page.assertSectionCount(community, 0, 3);
    page.check("community-trophy");
    page.assertSectionCount(community, 1, 3);
    page.filterCategory("donation", "2/13");
    page.filterStatus("checked");
    assert.deepEqual(page.checkboxIds(), ["check-donate-20", "check-community-trophy"]);
    page.search(language === "ko" ? "커뮤니티" : "Community");
    assert.deepEqual(page.sectionIds("donation"), ["community"]);
    page.filterCategory("bounty", "0/22");
  }
});

test("apparel sections and the completion reward start closed and keep their own counts", () => {
  const completion = { id: "apparel-completion", title: { ko: "백팩 장식", en: "Backpack Trophy" } };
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
  const legacy = { eventId: "polar-light-2026", version: 1, checked: ["drifa-mask", "armor-brand", "skill-set", "unleashed-drone"], apparel: 0 };
  source.records.set(storageKey, JSON.stringify(legacy));
  const expectedGroups = {
    drifa: ["drifa-mask", "weapon-set", "weapon-brand", "unleashed-patch"],
    jokull: ["jokull-patch", "armor-set", "armor-brand"],
    coldblooded: ["hunter-mask", "skill-set", "skill-brand", "coldblooded-patch"],
  };

  function assertBossRewards(page, headgearName, checked) {
    assert.deepEqual(page.bossSectionIds(), Object.keys(expectedGroups));
    assert.equal(page.checkboxIds("bosses").length, 11);
    for (const [groupId, ids] of Object.entries(expectedGroups)) {
      assert.deepEqual(page.checkboxIds(groupId).sort(), ids.map(id => `check-${id}`).sort());
      for (const id of ids) assert.equal(page.checkbox(id).props.checked, checked.includes(id), id);
      const boss = rewards.bossSections.find(section => section.id === groupId);
      page.assertSectionCount(boss, ids.filter(id => checked.includes(id)).length, ids.length);
    }
    assert.equal(page.checkbox("unleashed-drone").props.checked, checked.includes("unleashed-drone"));
    assert.deepEqual(page.checkboxIds("treasury-drone"), ["check-unleashed-drone"]);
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
  assert.equal(page.checkboxIds("bosses").length, 4);

  page.search("");
  assert.deepEqual(page.bossSectionIds(), allBosses);
  assert.equal(page.checkboxIds("bosses").length, 11);

  page.check("armor-set");
  page.filterStatus("checked");
  assert.deepEqual(page.bossSectionIds(), ["jokull"]);
  assert.deepEqual(page.checkboxIds("bosses"), ["check-armor-set"]);
  page.filterStatus("unchecked");
  assert.deepEqual(page.bossSectionIds(), allBosses);
  assert.equal(page.checkboxIds("bosses").length, 10);
});

test("Polar Light restores automatic and manual ownership without turning either into the other", async () => {
  const source = createSession();
  const korean = mount(source, "ko");
  const automatic = [
    ["treasury-vindicator", "owned-vindicator"],
    ["treasury-prima", "owned-prima"],
    ["blizzard", "owned-blizzard"],
  ];
  const manual = "owned-steel";
  const linkedReward = "treasury-steel";
  const unlinkedRewards = ["treasury-ravenous", "donate-20", "donate-60", "community-enforcer"];

  for (const id of unlinkedRewards) {
    korean.check(id);
    assert.equal(korean.checkbox(id).props.checked, true, id);
  }
  assert.equal(korean.progressCount("owned", 4), 0);
  assert.equal(korean.progressCount("reward", 52), 4);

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
    assert.equal(page.progressCount("owned", 4), 4);
    for (const id of unlinkedRewards) assert.equal(page.checkbox(id).props.checked, true, id);
  }

  assertOwnership(korean);
  assertOwnership(mount(source, "ko"));
  const english = mount(source, "en");
  assertOwnership(english);
  english.exportBackup();
  assert.equal(source.downloads.length, 1);
  const raw = await source.downloads[0].blob.text();
  const savedIds = [...unlinkedRewards, manual, linkedReward, ...automatic.map(([reward]) => reward)];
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

test("the four owned weapons count both Blizzard rewards once and restore old checks", async () => {
  const rewardIds = ["blizzard", "blizzard-proto"];
  const ownedIds = ["owned-vindicator", "owned-prima", "owned-steel", "owned-blizzard"];
  const gearIds = [...rewardIds, ...ownedIds].map(id => "check-" + id);
  const backup = JSON.stringify({
    eventId: "polar-light-2026", version: 1, checked: ["owned-blizzard-proto", "owned-enforcer"], apparel: 0,
  });

  for (const language of ["ko", "en"]) {
    const session = createSession();
    const page = mount(session, language);
    assert.deepEqual(page.checkboxIds().slice(-7), [...gearIds, "check-brumal"]);
    assert.ok(page.checkboxIds("community").includes("check-community-enforcer"));
    page.filterCategory("gear", "0/6");
    assert.deepEqual(page.checkboxIds(), gearIds);
    assert.deepEqual(page.checkboxIds("owned"), gearIds.slice(2));

    page.check("blizzard-proto");
    assert.equal(page.checkbox("blizzard").props.checked, false);
    assert.equal(page.checkbox("owned-blizzard").props.checked, true);
    assert.equal(page.checkbox("owned-blizzard").props.disabled, true);
    assert.equal(page.progressCount("owned", 4), 1);
    page.filterCategory("gear", "2/6");

    page.check("blizzard");
    assert.equal(page.progressCount("reward", 52), 2);
    assert.equal(page.progressCount("owned", 4), 1);
    page.filterCategory("gear", "3/6");
    page.check("blizzard-proto", false);
    assert.equal(page.checkbox("owned-blizzard").props.checked, true);
    assert.equal(page.checkbox("owned-blizzard").props.disabled, true);
    assert.equal(page.progressCount("owned", 4), 1);
    page.check("blizzard", false);
    assert.equal(page.checkbox("owned-blizzard").props.checked, false);
    assert.equal(page.checkbox("owned-blizzard").props.disabled, false);
    page.filterCategory("gear", "0/6");

    const legacySession = createSession();
    legacySession.records.set(progress.storageKey, backup);
    await page.importBackup(backup);
    for (const restored of [mount(legacySession, language), page]) {
      restored.filterCategory("gear", "1/6");
      assert.equal(restored.checkbox("owned-blizzard").props.checked, true);
      assert.equal(restored.checkbox("owned-blizzard").props.disabled, false);
      assert.equal(restored.progressCount("owned", 4), 1);
      assert.equal(restored.progressCount("reward", 52), 0);
      for (const id of rewardIds) assert.equal(restored.checkbox(id).props.checked, false, id);
    }
    page.exportBackup();
    const raw = await session.downloads[0].blob.text();
    assert.deepEqual(JSON.parse(raw), JSON.parse(backup));
  }
});

test("the owned weapons reuse their reward images in both languages", () => {
  const weapons = [
    ["vindicator", "빈디케이터", "Vindicator"],
    ["prima", "프리마 돈나", "Prima Donna"],
    ["steel", "스틸 앤 선즈 ACR", "Steel & Sons ACR"],
    ["blizzard", "블리자드", "Blizzard"],
  ];
  for (const language of ["ko", "en"]) {
    const page = mount(createSession(), language);
    for (const [id, koreanTitle, englishTitle] of weapons) {
      const { thumbnail, image } = page.preview(language === "ko" ? koreanTitle : englishTitle, "owned");
      const expected = assetPath + id + ".webp";
      assert.equal(thumbnail, expected, id);
      assert.equal(image, expected, id);
    }
  }
});
