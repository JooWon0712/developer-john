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

  flush();
  return {
    checkbox,
    check(id, checked = true) {
      const input = checkbox(id);
      assert.equal(input.props.disabled, false);
      const target = { checked };
      input.props.onChange({ target, currentTarget: target });
      flush();
    },
    checkboxIds() { return elements(isCheckbox).map(node => node.props.id); },
    apparelIds() {
      const group = element(node => node.props.id === "apparel", "apparel group");
      return elements(isCheckbox, group).map(node => node.props.id);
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
  const updated = { ...legacy, checked: [...legacy.checked, apparel] };
  const storageKey = "division2-polar-light-2026-local-v1";
  const source = createSession();
  source.records.set(storageKey, JSON.stringify(legacy));

  const korean = mount(source, "ko");
  const checkboxIds = korean.checkboxIds();
  const apparelIds = korean.apparelIds();
  assert.equal(checkboxIds.length, 98);
  assert.equal(new Set(checkboxIds).size, 98);
  assert.equal(apparelIds.length, 42);
  const expectedApparelIds = Array.from(rewards.apparelSections.flatMap(section => section.items), item => `check-${item.id}`);
  assert.deepEqual(apparelIds.sort(), expectedApparelIds.sort());
  assert.ok(apparelIds.includes(`check-${apparel}`));
  for (const id of legacy.checked) assert.equal(korean.checkbox(id).props.checked, true, id);
  assert.equal(korean.checkbox(apparel).props.checked, false);
  assert.equal(korean.apparelCount(), 3);
  korean.check(apparel);
  assert.equal(korean.checkbox(apparel).props.checked, true);
  assert.equal(korean.apparelCount(), 3);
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
  await freshEnglish.importBackup(raw);
  assert.equal(destination.confirmations.length, 1);
  const restoredKorean = mount(destination, "ko");
  for (const id of updated.checked) assert.equal(restoredKorean.checkbox(id).props.checked, true, id);
  assert.equal(restoredKorean.apparelCount(), 3);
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
