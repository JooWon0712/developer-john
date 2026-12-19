import type { Division2Language } from "../event-guides";

type Text = Record<Division2Language, string>;
const text = (ko: string, en: string): Text => ({ ko, en });

export const categories = {
  all: text("전체 항목", "All items"),
  projects: text("연휴 프로젝트", "Holiday Projects"),
  "login-drops": text("접속 보상·트위치 드롭스", "Login rewards & Twitch Drops"),
  bounty: text("현상수배", "Bounties"),
  boss: text("보스", "Bosses"),
  donation: text("열쇠 기부 보상", "Key donation rewards"),
  apparel: text("의류 상자·완료 보상", "Apparel & completion reward"),
  gear: text("무기·장비 보유", "Weapons & gear"),
  extras: text("프리미엄 번들 마스크", "Premium Bundle Mask"),
};

type Category = Exclude<keyof typeof categories, "all">;
type Kind = "bounty" | "task" | "reward" | "owned" | "related" | "optional" | "collection";
type Swatch = { width: number; height: number; left: number; top: number; size: number };
type Picture = { file: string; source: "steam" | "campaign" | "weapons" | "skins" | "expedition" | "capture" | "coldbloodedPatch" | "schematicIcons"; path?: string; swatch?: Swatch; cutout?: boolean };
export type Item = {
  id: string;
  sharedWith?: string;
  name: Text;
  shortName?: Text;
  tag: Text;
  detail: Text;
  picture?: Picture;
  kind?: Kind;
};
type Group = {
  id: string;
  category: Category;
  kind: Kind;
  title: Text;
  intro: Text;
  items: Item[];
};

function item(id: string, name: Text, tag: Text, detail: Text, picture?: Picture): Item {
  return { id, name, tag, detail, picture };
}

function weapon(name: string): Picture {
  return { file: name + ".webp", source: "weapons", path: name === "the-ravenous" ? name : undefined };
}

function skin(type: string, slug: string, directory = ""): Picture {
  return { file: directory + slug + ".webp", source: "skins", path: type + "/" + slug };
}

const pieces = {
  headgear: ["헤드기어", "Headgear", "masks"],
  mask: ["마스크", "Mask", "masks"],
  hat: ["모자", "Hat", "hats"],
  glasses: ["안경", "Glasses", "glasses"],
  jacket: ["재킷", "Jacket", "shirts"],
  shirt: ["셔츠", "Shirt", "shirts"],
  vest: ["조끼", "Vest", "vests"],
  backpack: ["백팩", "Backpack", "backpacks"],
  gloves: ["장갑", "Gloves", "gloves"],
  pants: ["바지", "Pants", "pants"],
  boots: ["부츠", "Boots", "shoes"],
  shoes: ["신발", "Shoes", "shoes"],
} as const;

const outfits: [string, Text, (keyof typeof pieces)[]][] = [
  ["calor", text("칼로르", "Calor"), ["headgear", "jacket", "vest", "gloves", "pants", "boots"]],
  ["antifreeze", text("안티프리즈", "Antifreeze"), ["headgear", "jacket", "vest", "gloves", "pants", "boots"]],
  ["nightfighter", text("나이트파이터", "Nightfighter"), ["headgear", "jacket", "backpack", "gloves", "pants", "boots"]],
  ["lowlight", text("로라이트", "Lowlight"), ["headgear", "jacket", "backpack", "gloves", "pants", "boots"]],
  ["snow-carnival", text("스노우 카니발", "Snow Carnival"), ["hat", "glasses", "mask", "shirt", "backpack", "pants", "shoes"]],
];

// The weapon skins and dyes include Jökull in place of Snow Carnival.
const finishes: [string, Text][] = [
  ...outfits.filter(([slug]) => slug !== "snow-carnival").map(([slug, name]): [string, Text] => [slug, name]),
  ["jokull", text("요쿨", "Jökull")],
];
const fromCache = text("극광 의류 상자", "Polar Light Apparel Cache");
const weaponSkin = text("무기 스킨", "Weapon skins");
const gearDye = text("장비 염색", "Gear dyes");

// Visible square inside each inventory screenshot, in source pixels.
const swatches: Record<string, Swatch> = {
  calor: { width: 1363, height: 675, left: 119, top: 418, size: 100 },
  antifreeze: { width: 1557, height: 654, left: 739, top: 419, size: 107 },
  nightfighter: { width: 1552, height: 466, left: 330, top: 105, size: 100 },
  lowlight: { width: 934, height: 436, left: 182, top: 250, size: 108 },
  jokull: { width: 1636, height: 645, left: 406, top: 396, size: 100 },
};

type RewardSection = Pick<Group, "id" | "title" | "items"> & { intro?: Text };
export const apparelSections: RewardSection[] = [
  ...outfits.map(([slug, set, parts]) => ({
    id: "apparel-" + slug,
    title: set,
    items: parts.map(part => {
      const [ko, en, type] = pieces[part];
      const name = text(set.ko + " " + ko, set.en + " " + en);
      const id = slug + "-" + part;
      return item("apparel-" + id, name, set, fromCache, skin(type, id, "collection/"));
    }),
  })),
  {
    id: "apparel-masks",
    title: text("마스크", "Mask"),
    // This cache item also counts toward free rewards.
    items: [{
      ...item("frosty-krampus", text("서리의 크람푸스", "Frosty Krampus Mask"),
        text("마스크", "Mask"), fromCache, skin("masks", "frosty-krampus")),
      kind: "reward",
    }],
  },
  {
    id: "weapon-skins",
    title: weaponSkin,
    items: finishes.map(([slug, name]) => ({
      id: "apparel-skin-" + slug,
      name: text(name.ko + " 무기 스킨", name.en + " Weapon Skin"),
      shortName: name, tag: weaponSkin, detail: fromCache,
      picture: skin("weapon-skins", slug, "collection/"),
    })),
  },
  {
    id: "gear-dyes",
    title: gearDye,
    items: finishes.map<Item>(([slug, name]) => ({
      id: "apparel-dye-" + slug,
      name: text(name.ko + " 장비 염색", name.en + " Gear Dye"),
      shortName: name, tag: gearDye, detail: fromCache,
      picture: { file: `collection/${slug}-dye.webp`, source: "capture", swatch: swatches[slug] },
    })),
  },
];

// Track the completion reward separately from the 42 cache items.
export const apparelCompletion: Item = {
  id: "apparel-trophy", kind: "reward",
  name: text("드리파 백팩 장식", "Drífa Backpack Trophy"),
  shortName: text("드리파", "Drífa"),
  tag: text("의류 수집 완료 보상", "Apparel completion reward"),
  detail: text("극광 의류 상자 42종을 모두 모으면 보라색 결정이 달린 ‘드리파’ 백팩 장식을 얻어요. 게임 내 의류 메뉴에서 장식을 확인한 뒤 체크하세요.",
    "Collect all 42 Polar Light Apparel Cache items to unlock the Drífa Backpack Trophy with a purple crystal. Check it off when you see it in your Apparel menu."),
  picture: skin("backpack-trophies", "drifa"),
};

const donations: [number, Text, Picture?][] = [
  [10, text("요쿨 부츠", "Jökull Boots"), skin("shoes", "jokull-boots")],
  [20, text("중첩 브로커", "Stack Broker"), weapon("stack")],
  [40, text("요쿨 장갑", "Jökull Gloves"), skin("gloves", "jokull-gloves")],
  [60, text("슈라우드", "Shroud"), weapon("shroud")],
  [80, text("요쿨 헤드기어", "Jökull Headgear"), skin("masks", "jokull-headgear")],
  [100, text("슈라우드용 폴라리스 스킨", "Polaris skin for Shroud"), skin("exotic-weapon-skins", "polaris")],
  [125, text("요쿨 바지", "Jökull Pants"), skin("pants", "jokull-pants")],
  [150, text("중첩 브로커용 아이스 팩 스킨", "Ice Pack skin for Stack Broker"), skin("weapon-skins", "ice-pack")],
  [175, text("요쿨 조끼", "Jökull Vest"), skin("vests", "jokull-vest")],
  [200, text("요쿨 셔츠", "Jökull Shirt"), skin("shirts", "jokull-shirt")],
];

const treasury = {
  ravenous: text("탐식자", "Ravenous"),
  steel: text("스틸 앤 선즈 ACR", "Steel & Sons ACR"),
  vindicator: text("빈디케이터", "Vindicator"),
  prima: text("프리마 돈나", "Prima Donna"),
};

// Keep reward IDs independent of the names SHD Intel uses for its models.
const whiteTuskSkins = [
  ["demolitionist", "demolitionist", text("유탄발사기", "Grenade Launcher"), text("폭파 전문가", "Demolitionist")],
  ["firewall", "fire", text("화염방사기", "Flamethrower"), text("화염방사병", "Firewall")],
  ["gunner", "gunner", text("미니건", "Minigun"), text("기관포병", "Gunner")],
  ["sharpshooter", "marksman", text("저격소총", "Sniper Rifle"), text("명사수", "Sharpshooter")],
  ["survivalist", "survivalist", text("석궁", "Crossbow"), text("생존 전문가", "Survivalist")],
  ["technician", "technician", text("미사일 발사기", "Missile Launcher"), text("기술 전문가", "Technician")],
] as const;

function santaPiece(id: string, name: Text, tag: Text): Item {
  return item(id, name, tag, text("콜드캐시 보물 상자에서 획득 확인", "Seen in a Cold Cash Treasury Cache"),
    { file: id + ".webp", source: "capture", cutout: true });
}

const santaItems: Item[] = [
  santaPiece("santa-hat", text("산타 모자", "Santa Hat"), text("머리 장식", "Headwear")),
  santaPiece("santa-beard", text("산타 수염", "Santa Beard"), text("목", "Neck")),
  santaPiece("santa-jacket", text("산타 재킷", "Santa Jacket"), text("상의", "Top")),
  santaPiece("santa-pants", text("산타 바지", "Santa Pants"), text("하의", "Legwear")),
  santaPiece("santa-boots", text("산타 부츠", "Santa Boots"), text("신발", "Footwear")),
];

export const whiteTuskLootNames = new Map([
  ["white-tusk-demolitionist", "White Tusk Demolitionist"],
  ["white-tusk-technician", "White Tusk Technician"],
]);

const whiteTuskItems = whiteTuskSkins.map(([id, model, weaponName, specialization]) => {
  const itemId = "white-tusk-" + id;
  const lootName = whiteTuskLootNames.get(itemId);
  const report = id === "survivalist"
    ? text("현상수배 마지막에 화이트 터스크 활 스킨을 받았다는 제보가 있어요. 석궁용인지와 게임 내 획득명은 미확인입니다.",
      "A player reported a White Tusk bow skin at the end of the bounty chain. The crossbow and the exact in-game name are unconfirmed.")
    : text("참고용 외형입니다. 이번 이벤트에서 이 스킨을 얻은 개별 사례는 미확인입니다.",
      "Reference image only. An individual drop of this skin during Polar Light is unconfirmed.");
  return item(
    itemId,
    text(weaponName.ko + " 스킨", lootName ?? "White Tusk " + weaponName.en),
    specialization,
    lootName
      ? text(id === "technician" ? "P-017 발사기용 스킨 · 콜드캐시 보물 상자에서 획득 확인" : "콜드캐시 보물 상자에서 획득 확인",
        `${weaponName.en} skin · Confirmed in Cold Cash loot`)
      : report,
    { file: "white-tusk-" + id + ".webp", source: "skins", path: "signature-weapon-skins/black-tusk-security-" + model },
  );
});

const coldbloodedPatch = item("coldblooded-patch", text("냉혈한 휘장", "Coldblooded"),
  text("강화 냉혈한 · 보물 상자", "Coldblooded Unleashed · Treasury Caches"),
  text("게임 내 밤에 뉴욕 도심의 시청 통제지점 근처에서 강화 냉혈한을 처치해 얻은 사례가 있어요. 이름과 무늬가 같아 현상수배의 냉혈한 휘장과 함께 체크되고, 전체 보상에는 한 번만 집계돼요.",
    "Players have found this patch on Coldblooded Unleashed near the City Hall control point in Civic Center at night. Its name and design match the bounty patch, so the two entries share one check and count once overall."),
  { file: "coldblooded-patch.webp", source: "coldbloodedPatch" });

export const bountySections: RewardSection[] = [
  {
    id: "bounties",
    title: text("현상수배 3단계", "Polar Light bounty chain"),
    intro: text("뉴욕에서 한파 추종자를 처치하세요. 월드 난이도가 높을수록 첫 현상수배가 나올 확률이 높아집니다. 연계 현상수배에서는 보물 상자 열쇠를 얻을 수 있어요.",
      "Defeat Freeze Followers in Lower Manhattan. Higher world difficulty improves your chance of finding the first bounty. Earn Treasury Cache Keys along the chain."),
    items: [
      item("bounty-1", text("기이한 불꽃", "Curious Spark"), text("첫 현상수배", "First bounty"),
        text("한파 추종자를 처치하거나 연휴 프로젝트를 마치면 받을 수 있어요.", "Find it on a Freeze Follower or complete a Holiday Project.")),
      item("bounty-2", text("냉동 화물", "Frozen Shipment"), text("2단계 현상수배", "Second bounty"),
        text("기이한 불꽃을 완료하면 열려요.", "Complete Curious Spark to unlock this bounty.")),
      item("bounty-3", text("콜드캐시", "Cold Cash"), text("3단계 현상수배", "Third bounty"),
        text("냉동 화물을 마치면 열려요. 콜드캐시 완료 후 보물 상자 열쇠 4개를 받아 마지막 방의 상자 4개를 연 사례가 있어요. 헤이븐에서 쓰는 극광 열쇠와는 달라요.",
          "Complete Frozen Shipment to unlock Cold Cash. Players have received four Treasury Cache Keys on completion and opened the four caches in the final room. These keys are separate from the Polar Keys used at Haven.")),
    ].map(entry => ({ ...entry, kind: "bounty" as const })),
  },
  {
    id: "santa", title: text("의류", "Apparel"), items: santaItems,
    intro: text("복각 산타 의류 5종은 헤이븐 의류 상자 42종과 따로 집계해요. 산타 수염은 의류 메뉴의 ‘목’에서 찾을 수 있어요.",
      "These five returning Santa items are separate from the 42 Haven Apparel Cache items. Look for Santa Beard under Neck."),
  },
  {
    id: "white-tusk", title: weaponSkin, items: whiteTuskItems,
    intro: text("화이트 터스크 전문화 무기 스킨 6종 중 유탄발사기와 미사일 발사기 스킨은 콜드캐시 보물 상자에서 획득한 사례가 있어요.",
      "Of the six White Tusk specialization skins, the Demolitionist grenade launcher and Technician missile launcher skins have been found in Cold Cash Treasury Caches."),
  },
  {
    id: "treasury-patch", title: text("휘장", "Arm patches"),
    items: [
      item("drifa-patch", text("드리파", "Drífa Arm Patch"), text("의류 · 휘장", "Apparel · Patch"),
        text("상자에서 확인한 보라색과 파란색 줄무늬 휘장이에요. 강화 드리파가 주는 휘장과 같은지는 확인되지 않았어요.",
          "This purple and blue striped patch was found in a Treasury Cache. It is unclear whether Drífa Unleashed drops the same patch."),
        { file: "drifa-patch.webp", source: "capture" }),
      {
        ...coldbloodedPatch,
        id: "treasury-coldblooded-patch", sharedWith: coldbloodedPatch.id,
        name: text("냉혈한", "Coldblooded Arm Patch"), tag: text("의류 · 휘장", "Apparel · Patch"),
        detail: text("콜드캐시 마지막 보물 상자에서 확인했어요. 초록색 물결 아래에 POLAR LIGHT라고 적혀 있어요. 보스 목록의 냉혈한 휘장과 함께 체크되고, 전체 보상에는 한 번만 집계돼요.",
          "Found in a Treasury Cache at the end of Cold Cash. Look for a green wave above POLAR LIGHT. This shares a check with the Coldblooded patch under Bosses and counts once overall."),
      },
      item("krampus-patch", text("크람푸스", "Krampus Arm Patch"), text("의류 · 휘장", "Apparel · Patch"),
        text("콜드캐시 마지막 방의 보물 상자에서 획득한 팔 휘장이에요. 파란색과 분홍색 빛이 부채꼴로 퍼지고 아래에 POLAR LIGHT라고 적혀 있어요.",
          "Found in a Treasury Cache in the final room of Cold Cash. Blue and pink rays fan out above the words POLAR LIGHT."),
        { file: "krampus-patch.webp", source: "capture" }),
    ],
  },
  {
    id: "treasury-drone", title: text("드론 시각 효과", "Drone VFX"),
    items: [
      item("unleashed-drone", text("극광 드론 시각 효과", "Polar Light Drone VFX"), text("콜드캐시 · 보물 상자", "Cold Cash · Treasury Caches"),
        text("콜드캐시 마지막 방의 보물 상자에서 파란색 드론 효과를 얻은 사례가 있어요. 강화 드리파를 처치해도 드론 효과를 받지 못한 사례가 있어요.",
          "Players have received the blue drone effect from Treasury Caches in the final room of Cold Cash. Some players defeated Drífa Unleashed without receiving the effect.")),
    ],
  },
  {
    id: "treasury",
    title: text("보물 상자 · 특급 무기 4종", "Treasury Caches · Four featured Exotics"),
    intro: text("상자마다 나올 수 있는 특급 무기가 달라요. 원하는 무기가 표시된 상자를 열고 직접 얻은 무기만 체크하세요. 같은 상자에 열쇠를 여러 번 쓴 사례도 있어요. 공식 획득 확률은 미공개예요.",
      "Each cache features a different Exotic. Open the cache for the weapon you want and check only weapons you received. Players report spending multiple keys on the same cache. Official drop rates are unknown."),
    items: Object.entries(treasury).map(([id, name]) => item("treasury-" + id, name, text("확률 보상", "Chance drop"),
      text(`${name.ko} 전용 보물 상자에서 나올 수 있어요.`, `Open the Treasury Cache featuring ${name.en}.`),
      weapon(id === "ravenous" ? "the-ravenous" : id))),
  },
];

export const donationSections: RewardSection[] = [
  {
    id: "personal",
    title: text("개인 기부 보상", "Personal donation milestones"),
    intro: text("헤이븐 이벤트 상인에게 극광 열쇠를 기부하세요. 누적 200개를 기부하면 마지막 보상까지 열려요.",
      "Donate Polar Keys through the Community Cache at Haven. The last personal reward unlocks at 200 keys."),
    items: donations.map(([keys, name, picture]) => item("donate-" + keys, name, text(`누적 ${keys}개`, `${keys} keys total`),
      text(`극광 열쇠 ${keys}개 기부 보상`, `Donate a total of ${keys} Polar Keys.`), picture)),
  },
  {
    id: "community",
    title: text("커뮤니티 기부 보상", "Community donations"),
    intro: text("각 목표가 진행 중일 때 극광 열쇠를 1개 이상 기부해야 해당 보상을 받아요. 기부한 열쇠는 진행 중인 모든 목표에 반영됩니다.",
      "Contribute at least one Polar Key while a goal is active to qualify for its reward. Each donation counts toward all active goals."),
    items: [
      item("community-headgear", text("요쿨 언리시드 헤드기어", "Jökull Unleashed Headgear"), text("전체 500만 개", "5 million keys"),
        text("커뮤니티의 첫 기부 목표 달성 보상입니다.", "Unlocked at the first community milestone."), skin("masks", "jokull-unleashed-headgear")),
      item("community-trophy", text("드리파 언리시드 백팩 장식", "Drífa Unleashed VFX Backpack Trophy"), text("전체 1,000만 개", "10 million keys"),
        text("초록색 결정에 시각 효과가 적용된 백팩 장식입니다.", "A green crystal backpack trophy with a visual effect."), skin("backpack-trophies", "drifa-unleashed")),
      item("community-enforcer", text("집행자", "Enforcer"), text("전체 2,000만 개", "20 million keys"),
        text("프로토타입으로 승급할 수 없는 네임드 산탄총입니다.", "A Named Shotgun that cannot be upgraded to Prototype."), weapon("enforcer")),
    ],
  },
];

const blizzard = text("블리자드 · 일반", "Blizzard · Standard");
const prototype = text("블리자드 · 프로토타입", "Blizzard · Prototype");
type Gear = [id: string, claimIds: string[], name: Text, detail: Text];
const owned: Gear[] = [
  ...(["vindicator", "prima", "steel"] as const).map((id): Gear =>
    [id, ["treasury-" + id], treasury[id], text("극광 현상수배 보물 상자에서 확률 획득", "Chance drop from a Polar Light Treasury Cache")]),
  ["blizzard", ["blizzard", "blizzard-proto"], text("블리자드", "Blizzard"),
    text("일반과 프로토타입 중 하나만 있어도 보유로 표시돼요. 일반은 뉴욕 냉각 장치에서도 나와요.",
      "Either the standard or prototype version counts. The standard version can also drop from Polarizers in New York.")],
];
export const gearClaims = new Map(owned.map(([id, claimIds]) => ["owned-" + id, claimIds]));

const cores = {
  weapon: text("무기 대미지", "Weapon Damage"),
  armor: text("방어도", "Armor"),
  skill: text("스킬 등급", "Skill Tier"),
};

const schematicIcons = {
  gear: { file: "gear-set-schematic.svg", source: "schematicIcons" },
  brand: { file: "brand-set-schematic.svg", source: "schematicIcons" },
} satisfies Record<string, Picture>;

function coreSchematics(id: keyof typeof cores): Item[] {
  const core = cores[id];
  const target = core.ko + (id === "skill" ? "으로" : "로");
  return [
    item(id + "-set", text(`장비 코어: ${core.ko}`, `Gear Core: ${core.en}`),
      text("장비 세트용 · 핵심 속성 설계도", "Gear Set · Core schematic"),
      text(`프로토타입 장비 세트의 핵심 속성을 ${target} 변경합니다.`,
        `Replaces the core attribute on a Prototype Gear Set piece with ${core.en}.`), schematicIcons.gear),
    item(id + "-brand", text(`브랜드 코어: ${core.ko}`, `Brand Core: ${core.en}`),
      text("브랜드 세트용 · 핵심 속성 설계도", "Brand Set · Core schematic"),
      id === "skill"
        ? text("심화 레벨 10이 필요해요. 브랜드 세트 장비의 핵심 속성을 스킬 등급 +1.5로 변경합니다.",
          "Requires Expertise Level 10. Replaces the core attribute on a Brand Set piece with +1.5 Skill Tier.")
        : text(`프로토타입 브랜드 장비의 핵심 속성을 ${target} 변경합니다.`,
          `Replaces the core attribute on a Prototype Brand Set piece with ${core.en}.`), schematicIcons.brand),
  ];
}

const drops: [string, Text, Text, string][] = [
  ["polar-1", text("극광 팔 휘장 1", "Polar Arm Patch 1"), text("누적 30분", "30 minutes"), "polar1"],
  ["legacy", text("레거시 트위치 상자", "Legacy Twitch Cache"), text("누적 1시간", "1 hour"), "legacy"],
  ["polar-2", text("극광 팔 휘장 2", "Polar Arm Patch 2"), text("누적 2시간", "2 hours"), "polar2"],
  ["exotic", text("특급 상자", "Exotic Cache"), text("누적 3시간", "3 hours"), "exotic"],
  ["weapon", text("극광 무기 스킨", "Polar Light Weapon Skin"), text("누적 4시간", "4 hours"), "weapon"],
];

type BossSection = RewardSection & { intro: Text; alias?: string };
export const bossSections: BossSection[] = [
  {
    id: "drifa",
    title: text("드리파", "Drífa"),
    intro: text("로어 맨해튼에서 드리파를 처치하면 마스크를 얻어요. 현상수배 밖에서 처치하면 극광 열쇠도 받아요. 무기 대미지 설계도는 드리파와 강화 드리파 모두에게서 나올 수 있어요.",
      "Defeat Drífa in Lower Manhattan for her mask. Outside bounties she also drops a Polar Key. Both Drífa and Drífa Unleashed can drop Weapon Damage schematics."),
    items: [
      item("drifa-mask", text("드리파 언리시드 헤드기어", "Drífa Unleashed Headgear"), text("특급 마스크", "Exotic mask"),
        text("의류 메뉴의 마스크 목록에서 푸른 얼음이 얼굴을 덮은 헤드기어를 찾으세요.",
          "Under Apparel → Masks, look for the headgear with a visor covered in blue ice."),
        skin("masks", "drifa-unleashed-headgear")),
      ...coreSchematics("weapon"),
      item("unleashed-patch", text("극광 팔 휘장", "Polar Light Arm Patch"), text("강화 드리파", "Drífa Unleashed"),
        text("게임 내 밤에 뉴욕 도심(Civic Center)에서 영웅 난이도로 혼자 강화 드리파를 처치해 휘장을 얻은 사례가 있어요. 콜드캐시 보물 상자의 ‘드리파’ 휘장과 같은지는 확인되지 않아 따로 기록해요.",
          "Players report getting a patch from Drífa Unleashed solo on Heroic in Civic Center at night in the game. We track it separately until we can confirm whether it matches the Drífa patch from Cold Cash Treasury Caches.")),
    ],
  },
  {
    id: "jokull",
    title: text("요쿨", "Jökull"),
    intro: text("로어 맨해튼에서 요쿨을 처치하면 휘장을 얻어요. 현상수배 밖에서 처치하면 극광 열쇠도 받아요. 방어도 설계도 2종은 확률에 따라 나와요.",
      "Defeat Jökull in Lower Manhattan for his arm patch and a chance at Armor schematics. Outside bounties he also drops a Polar Key."),
    items: [
      item("jokull-patch", text("요쿨", "Jökull Arm Patch"), text("의류 · 휘장", "Apparel · Patch"),
        text("전리품에 ‘요쿨’로 표시되는 팔 휘장이에요. 초록색과 청록색 무늬 아래에 POLAR LIGHT라고 적혀 있어요.",
          "Look for the black arm patch with a green and teal design above the words POLAR LIGHT."),
        { file: "jokull-patch.webp", source: "capture" }),
      ...coreSchematics("armor"),
    ],
  },
  {
    id: "coldblooded",
    title: text("냉혈한", "Coldblooded Hunter"),
    alias: "콜드블러디드 헌터",
    intro: text("냉혈한을 한 번 처치해 저체온 마스크와 ‘브랜드 코어: 스킬 등급’ 설계도를 함께 얻은 사례가 있어요. 장비 세트용 설계도는 커뮤니티 자료에 나온 별도 보상이에요.",
      "One Coldblooded kill dropped both the Hypothermia Mask and Brand Core: Skill Tier. The community list also reports Gear Core: Skill Tier as a separate drop."),
    items: [
      item("hunter-mask", text("저체온 마스크", "Hypothermia Mask"), text("특급 마스크", "Exotic mask"),
        text("냉혈한 처치 후 전리품에서 획득하세요. 의류 메뉴의 마스크 목록에서 흰 해골 모양에 검은 고정쇠가 달린 마스크를 찾으세요.",
          "Loot the mask after defeating Coldblooded. Under Apparel → Masks, look for a white skull with black fasteners. The Coldblooded Mask is a separate cosmetic."),
        skin("masks", "hypothermia-mask")),
      coldbloodedPatch,
      ...coreSchematics("skill"),
    ],
  },
];

export const loginDropSections: RewardSection[] = [
  {
    id: "login",
    title: text("무료 접속 보상", "Free login rewards"),
    intro: text("각 행사 기간에 접속한 뒤 게임 내 우편함에서 보상을 확인하세요.",
      "Check your in-game mailbox after logging in during each event."),
    items: [
      item("login-mask", text("한파 마스크", "Cold Weave Mask"), text("극광 · 12월 17일~1월 7일", "Polar Light · Dec 17 – Jan 7"),
        text("극광 기간에 접속하세요. 공지 본문에는 Cold Weave, 이미지에는 Cold Wave로 표기돼요.", "Log in during Polar Light. The announcement calls it Cold Weave and the artwork says Cold Wave."),
        { file: "coldWeave.jpg", source: "steam" }),
      {
        ...item("login-survive-fest-expedition", text("서바이벌 축제 2026 원정 휘장", "Survive Fest 2026 Expedition Patch"),
          text("서바이벌 축제 · 12월 10~15일", "Survive Fest · Dec 10–15"),
          text("이 기간에 접속한 요원에게 축제 종료 후 지급되는 휘장입니다.", "Agents who logged in during Survive Fest receive this patch after the festival."),
          { file: "survive-fest-2026.jpg", source: "expedition" }),
        kind: "related",
      },
    ],
  },
  {
    id: "drops",
    title: text("트위치 드롭스 5종", "Twitch Drops"),
    intro: text("Ubisoft와 Twitch 계정을 연결하고 12월 18일 00:00부터 24일 23:59까지(한국시간) 드롭스 참여 방송을 시청하세요. 시청 시간을 채울 때마다 트위치 보관함에서 직접 수령하세요.",
      "Link Ubisoft and Twitch, then watch eligible streams from Dec 18 at 00:00 to Dec 24 at 23:59 KST. Claim each unlocked reward in your Twitch inventory."),
    items: drops.map(([id, name, time, image]) => item("twitch-" + id, name, time,
      id === "legacy" ? text("과거 트위치 보상 상자입니다. 개별 확률은 미공개예요.", "Contains past Twitch rewards. Individual drop rates are undisclosed.")
        : text("트위치 드롭스 보관함에서 수령하세요.", "Claim in your Twitch Drops Inventory."),
      { file: image + ".png", source: "campaign" })),
  },
];

export const groups: Group[] = [
  {
    id: "projects", category: "projects", kind: "task",
    title: text("연휴 프로젝트 5개", "Holiday Projects"),
    intro: text("12월 24일부터 하루에 하나씩 열려요. 1월 7일까지 순서대로 마치세요. 통제 지점 점령, 감정 표현 등 각 프로젝트의 목표는 게임에서 확인하세요.",
      "A new project opens each day from December 24 to 28. Complete them in order by January 7. Check the in-game objectives for control points and emotes."),
    items: Array.from({ length: 5 }, (_, index) => item(`holiday-${index + 1}`,
      text(`연휴 프로젝트 ${index + 1}`, `Holiday Project ${index + 1}`),
      text(`12월 ${24 + index}일 공개`, `Opens December ${24 + index}`),
      text("완료하면 기이한 불꽃 현상수배를 받아요.", "Finish this project to receive a Curious Spark bounty."))),
  },
  {
    id: "login-drops", category: "login-drops", kind: "reward",
    title: categories["login-drops"],
    intro: text("접속 보상 2종과 트위치 드롭스 5종을 기록하세요. 서바이벌 축제 원정 휘장은 극광 무료 보상 수에서 제외돼요.",
      "Track two login rewards and five Twitch Drops. The Survive Fest Expedition Patch does not count toward free Polar Light rewards."),
    items: loginDropSections.flatMap(section => section.items),
  },
  {
    id: "bounty", category: "bounty", kind: "reward",
    title: categories.bounty,
    intro: text("현상수배 3단계를 마치고 콜드캐시 마지막 방에서 보물 상자 열쇠로 상자를 여세요. 복각 의류와 휘장의 전체 목록과 개별 획득 확률은 공개되지 않았어요.",
      "Finish the bounty chain and use Treasury Cache Keys in the final room of Cold Cash. The full list of returning apparel and patches and their individual drop rates have not been published."),
    items: bountySections.flatMap(section => section.items),
  },
  {
    id: "bosses", category: "boss", kind: "reward",
    title: categories.boss,
    intro: text("핵심 속성 설계도 6종은 고급 장비 설계도 상자에서도 나와요. ‘브랜드 코어: 스킬 등급’ 외 5종은 영문명을 번역해 실제 표기와 다를 수 있어요.",
      "All six core attribute schematics can also drop from Advanced Gear Schematic Caches."),
    items: bossSections.flatMap(section => section.items),
  },
  {
    id: "donation", category: "donation", kind: "reward",
    title: categories.donation,
    intro: text("헤이븐 이벤트 상인의 커뮤니티 상자에 극광 열쇠를 기부하세요. 한 번 기부하면 개인 누적 수량과 진행 중인 커뮤니티 목표에 함께 반영돼요.",
      "Donate Polar Keys to the Community Cache at Haven. Each key counts toward both your personal total and active community goals."),
    items: donationSections.flatMap(section => section.items),
  },
  {
    id: "apparel", category: "apparel", kind: "collection",
    title: text("의류 상자 42종 + 보상 1개", "Apparel Cache · 42 items + 1 reward"),
    intro: text("극광 열쇠 1개로 중복 없이 외형 1종을 얻어요. 42종을 모두 모으면 백팩 장식 ‘드리파’를 받아요. 서리의 크람푸스와 드리파는 무료 보상 수에도 포함돼요.",
      "Each Polar Key gives one new item. Collect all 42 to unlock the Drífa Backpack Trophy. Both the trophy and the Frosty Krampus Mask count toward free rewards."),
    items: [apparelCompletion, ...apparelSections.flatMap(section => section.items)],
  },
  {
    id: "gear-cache", category: "gear", kind: "reward",
    title: text("헤이븐 장비 상자 · 블리자드", "Haven Gear Cache · Blizzard"),
    intro: text("뉴욕 헤이븐의 이벤트 상인에게서 ‘장비 상자’를 선택하고 극광 열쇠로 여세요. 열쇠는 현상수배 밖에서 한파 추종자나 이벤트 보스를 처치해 모을 수 있어요. 블리자드는 SRS A1 기반 네임드 지정사수소총으로, 조준해 징표를 붙인 적들에게 피해를 나눠 줍니다.",
      "Visit the event vendor at Haven in New York, select Gear Cache and open it with Polar Keys. Earn keys by defeating Freeze Followers or event bosses outside bounties. Blizzard is a named SRS A1 marksman rifle that splits damage among enemies you mark by aiming at them."),
    items: [
      item("blizzard", blizzard, text("장비 상자당 7%", "7% per Gear Cache"),
        text("뉴욕 로어 맨해튼 20곳에 있는 냉각 장치를 끄면 블리자드가 나올 수 있어요. 장치마다 하루 한 번 전리품을 받을 수 있고, 장치에서 블리자드가 나올 확률은 공개되지 않았어요.",
          "Players have also found Blizzard by switching off a Polarizer in Lower Manhattan. Each of the 20 devices gives loot once a day. The drop rate from Polarizers is unknown."), weapon("blizzard")),
      item("blizzard-proto", prototype, text("장비 상자당 1%", "1% per Gear Cache"),
        text("헤이븐 장비 상자에서 획득합니다. 이미지는 기본 외형입니다.", "Open Gear Caches at Haven. The image shows the standard version."), weapon("blizzard")),
    ],
  },
  {
    id: "owned", category: "gear", kind: "owned",
    title: text("주요 장비 보유", "Gear owned"),
    intro: text("아래 무기는 보상 수령을 체크하면 보유로도 표시돼요. 전에 얻은 무기는 여기서 직접 체크하세요. 보유 기록은 보상 수령 수에 포함되지 않아요.",
      "Claiming any of these weapons also marks it as owned. Mark previously owned weapons here without adding to your reward count."),
    items: owned.map(([id, , name, detail]) => item("owned-" + id, name, text("보유 확인", "Ownership"), detail, weapon(id))),
  },
  {
    id: "paid", category: "extras", kind: "optional",
    title: categories.extras,
    intro: text("번들에 포함된 겨울의 마스크는 극광 무료 보상 집계에서 제외됩니다.", "The Brumal Mask is part of a paid bundle and does not count toward free Polar Light rewards."),
    items: [
      item("brumal", text("겨울의 마스크", "Brumal Mask"), text("유료 상품", "Paid bundle"),
        text("프리미엄 크레디트 2,600개를 포함한 1회 구매 상품입니다.", "Included in a one-time offer with 2,600 Premium Credits."), skin("masks", "brumal-mask")),
    ],
  },
];
