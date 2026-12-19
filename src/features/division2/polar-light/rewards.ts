import type { Division2Language } from "../event-guides";

type Text = Record<Division2Language, string>;
const text = (ko: string, en: string): Text => ({ ko, en });

export const categories = {
  all: text("전체 항목", "All items"),
  twitch: text("트위치 드롭스", "Twitch Drops"),
  login: text("접속 보상", "Login rewards"),
  bounty: text("현상수배·프로젝트", "Bounties & projects"),
  boss: text("보스", "Bosses"),
  donation: text("기부 보상", "Donation rewards"),
  apparel: text("의류 상자·완료 보상", "Apparel & completion reward"),
  whiteTusk: text("화이트 터스크 스킨", "White Tusk skins"),
  extras: text("프리미엄 번들 마스크", "Premium Bundle Mask"),
  gear: text("무기·장비 보유", "Weapons & gear"),
};

type Category = Exclude<keyof typeof categories, "all">;
type Kind = "bounty" | "task" | "reward" | "owned" | "related" | "optional" | "collection";
type Swatch = { width: number; height: number; left: number; top: number; size: number };
type Picture = { file: string; source: "steam" | "campaign" | "weapons" | "skins" | "expedition" | "capture" | "coldbloodedPatch" | "schematicIcons"; path?: string; swatch?: Swatch };
export type Item = {
  id: string;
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

// The trophy is claimed separately and is never one of the 42 cache items.
export const apparelCompletion: Item = {
  id: "apparel-trophy", kind: "reward",
  name: text("드리파 백팩 장식", "Drífa Backpack Trophy"),
  tag: text("의류 수집 완료 보상", "Apparel completion reward"),
  detail: text("의류 상자 42종을 모두 모은 뒤 보라색 결정이 달린 백팩 장식을 직접 받으면 체크하세요.",
    "After collecting all 42 apparel cache items, check this when you claim the backpack trophy with a purple crystal."),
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

const treasury: [string, Text][] = [
  ["ravenous", text("탐식자", "Ravenous")],
  ["steel", text("스틸 앤 선즈 ACR", "Steel & Sons ACR")],
  ["vindicator", text("빈디케이터", "Vindicator")],
  ["prima", text("프리마돈나", "Prima Donna")],
];

// Keep reward IDs independent of the names SHD Intel uses for its models.
const whiteTuskSkins = [
  ["demolitionist", "demolitionist", text("유탄발사기", "Grenade Launcher"), text("폭파 전문가", "Demolitionist")],
  ["firewall", "fire", text("화염방사기", "Flamethrower"), text("화염방사병", "Firewall")],
  ["gunner", "gunner", text("미니건", "Minigun"), text("기관포병", "Gunner")],
  ["sharpshooter", "marksman", text("저격소총", "Sniper Rifle"), text("명사수", "Sharpshooter")],
  ["survivalist", "survivalist", text("석궁", "Crossbow"), text("생존 전문가", "Survivalist")],
  ["technician", "technician", text("미사일 발사기", "Missile Launcher"), text("기술 전문가", "Technician")],
] as const;

const blizzard = text("블리자드 · 일반", "Blizzard · Standard");
const prototype = text("블리자드 · 프로토타입", "Blizzard · Prototype");
type Gear = [id: string, claimId: string, name: Text, detail: Text];
const owned: Gear[] = [
  ...treasury.map(([id, name]): Gear =>
    [id, "treasury-" + id, name, text("극광 현상수배 보물 상자에서 확률 획득", "Chance drop from a Polar Light Treasury Cache")]),
  ["stack", "donate-20", text("중첩 브로커", "Stack Broker"), text("개인 기부 20개 또는 헤이븐 장비 상자", "Donate 20 Polar Keys or open Gear Caches at Haven")],
  ["shroud", "donate-60", text("슈라우드", "Shroud"), text("개인 기부 60개", "Donate 60 Polar Keys")],
  ["enforcer", "community-enforcer", text("집행자", "Enforcer"), text("커뮤니티 2,000만 개 달성 및 해당 목표에 기부", "Contribute to the 20 million key community goal")],
  ["blizzard", "blizzard", blizzard, text("헤이븐 장비 상자당 7% · 뉴욕 냉각 장치에서도 획득 가능", "7% per Gear Cache at Haven. Players have also found Blizzard at Polarizers in New York.")],
  ["blizzard-proto", "blizzard-proto", prototype, text("헤이븐 장비 상자에서 1%", "1% chance per Gear Cache at Haven")],
];
export const gearClaims = new Map(owned.map(([id, claimId]) => ["owned-" + id, claimId]));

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
      item("unleashed-drone", text("극광 드론 시각 효과", "Polar Light Drone VFX"), text("강화 드리파 · 보물 상자", "Drífa Unleashed · Treasury Caches"),
        text("게임 내 밤에 뉴욕 도심(Civic Center)에서 영웅 난이도로 혼자 강화 드리파에 도전하세요. 콜드캐시 마지막 방의 보물 상자에서도 푸른 드론 효과가 나올 수 있어요. 두 곳 모두 확률 보상입니다.",
          "Hunt Drífa Unleashed solo on Heroic in Civic Center at night. The blue drone effect can also drop from the Treasury Caches at the end of Cold Cash. Neither route guarantees it.")),
      item("unleashed-patch", text("극광 팔 휘장", "Polar Light Arm Patch"), text("강화 드리파", "Drífa Unleashed"),
        text("게임 내 밤에 뉴욕 도심(Civic Center)에서 영웅 난이도로 혼자 강화 드리파를 처치하세요. 트위치 드롭스 휘장과는 별개예요.",
          "Hunt Drífa Unleashed solo on Heroic in Civic Center at night in the game. This patch is separate from the Twitch Drops.")),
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
      item("coldblooded-patch", text("냉혈한 휘장", "Coldblooded"), text("강화 냉혈한 · 팔 휘장", "Coldblooded Unleashed · Arm patch"),
        text("게임 내 밤에 뉴욕 도심의 시청 통제지점 근처에서 강화 냉혈한을 처치해 얻은 사례가 있어요. 초록색 물결무늬와 POLAR LIGHT 문구로 구별하세요. 한국어 아이템 이름은 미확인입니다.",
          "Players report getting this patch from Coldblooded Unleashed near the City Hall control point in Civic Center at night. Look for a green wave above the words POLAR LIGHT."),
        { file: "coldblooded-patch.webp", source: "coldbloodedPatch" }),
      ...coreSchematics("skill"),
    ],
  },
];

export const groups: Group[] = [
  {
    id: "drops", category: "twitch", kind: "reward",
    title: text("트위치 드롭스 5종", "Twitch Drops"),
    intro: text("Ubisoft와 Twitch 계정을 연결하고 12월 18일 00:00부터 24일 23:59까지(한국시간) 드롭스 참여 방송을 시청하세요. 시청 시간을 채울 때마다 트위치 보관함에서 직접 수령하세요.",
      "Link Ubisoft and Twitch, then watch eligible streams from Dec 18 at 00:00 to Dec 24 at 23:59 KST. Claim each unlocked reward in your Twitch inventory."),
    items: drops.map(([id, name, time, image]) => item("twitch-" + id, name, time,
      id === "legacy" ? text("과거 트위치 보상 상자입니다. 개별 확률은 미공개예요.", "Contains past Twitch rewards. Individual drop rates are undisclosed.")
        : text("트위치 드롭스 보관함에서 수령하세요.", "Claim in your Twitch Drops Inventory."),
      { file: image + ".png", source: "campaign" })),
  },
  {
    id: "login", category: "login", kind: "reward",
    title: text("무료 접속 보상", "Free login rewards"),
    intro: text("두 보상은 각각 해당 기간에 디비전 2에 접속하면 우편함으로 지급됩니다. 극광 수령 수에는 한파 마스크만 포함돼요.",
      "Check your in-game mailbox after logging in during each event. Only the Cold Weave mask counts toward Polar Light rewards."),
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
    id: "bounties", category: "bounty", kind: "bounty",
    title: text("극광 현상수배 3단계", "Polar Light bounty chain"),
    intro: text("뉴욕에서 한파 추종자를 처치하세요. 월드 난이도가 높을수록 첫 현상수배가 나올 확률이 높아집니다. 연계 현상수배에서는 보물 상자 열쇠를 얻을 수 있어요.",
      "Defeat Freeze Followers in Lower Manhattan. Higher world difficulty improves your chance of finding the first bounty. Earn Treasury Cache Keys along the chain."),
    items: [
      item("bounty-1", text("기이한 불꽃", "Curious Spark"), text("첫 현상수배", "First bounty"),
        text("한파 추종자를 처치하거나 연휴 프로젝트를 마치면 받을 수 있어요.", "Find it on a Freeze Follower or complete a Holiday Project.")),
      item("bounty-2", text("냉동 화물", "Frozen Shipment"), text("2단계 현상수배", "Second bounty"),
        text("기이한 불꽃을 완료하면 열려요.", "Complete Curious Spark to unlock this bounty.")),
      item("bounty-3", text("콜드캐시", "Cold Cash"), text("3단계 현상수배", "Third bounty"),
        text("냉동 화물을 마치면 열려요. 콜드캐시를 완료하면 마지막 방의 보물 상자 4개를 보물 상자 열쇠로 열 수 있어요. 한국어 이름은 국내 이용자 표기입니다.",
          "Complete Frozen Shipment to unlock Cold Cash. Finish the bounty and use Treasury Cache Keys to open the four caches in the last room.")),
    ],
  },
  {
    id: "projects", category: "bounty", kind: "task",
    title: text("연휴 프로젝트 5개", "Holiday Projects"),
    intro: text("12월 24일부터 하루에 하나씩 열려요. 1월 7일까지 순서대로 마치세요. 통제 지점 점령, 감정 표현 등 각 프로젝트의 목표는 게임에서 확인하세요.",
      "A new project opens each day from December 24 to 28. Complete them in order by January 7. Check the in-game objectives for control points and emotes."),
    items: Array.from({ length: 5 }, (_, index) => item(`holiday-${index + 1}`,
      text(`연휴 프로젝트 ${index + 1}`, `Holiday Project ${index + 1}`),
      text(`12월 ${24 + index}일 공개`, `Opens December ${24 + index}`),
      text("완료하면 기이한 불꽃 현상수배를 받아요.", "Finish this project to receive a Curious Spark bounty."))),
  },
  {
    id: "bosses", category: "boss", kind: "reward",
    title: categories.boss,
    intro: text("핵심 속성 설계도 6종은 고급 장비 설계도 상자에서도 나와요. ‘브랜드 코어: 스킬 등급’ 외 5종은 영문명을 번역해 실제 표기와 다를 수 있어요.",
      "All six core attribute schematics can also drop from Advanced Gear Schematic Caches."),
    items: bossSections.flatMap(section => section.items),
  },
  {
    id: "personal", category: "donation", kind: "reward",
    title: text("개인 열쇠 기부 보상", "Personal donation milestones"),
    intro: text("헤이븐 이벤트 상인에게 극광 열쇠를 기부하세요. 누적 200개를 기부하면 마지막 보상까지 열려요.",
      "Donate Polar Keys through the Community Cache at Haven. The last personal reward unlocks at 200 keys."),
    items: donations.map(([keys, name, picture]) => item("donate-" + keys, name, text(`누적 ${keys}개`, `${keys} keys total`),
      text(`극광 열쇠 ${keys}개 기부 보상`, `Donate a total of ${keys} Polar Keys.`), picture)),
  },
  {
    id: "community", category: "donation", kind: "reward",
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
  {
    id: "apparel", category: "apparel", kind: "collection",
    title: text("의류 상자 42종 + 보상 1개", "Apparel Cache · 42 items + 1 reward"),
    intro: text("극광 열쇠 1개로 중복 없이 외형 1종을 얻어요. 분류를 펼쳐 수집한 항목을 체크하세요. 서리의 크람푸스와 드리파 백팩 장식은 무료 보상 수에도 포함됩니다.",
      "Each Polar Key gives one new item. Expand a section to check off what you collected. The Frosty Krampus Mask and Drífa Backpack Trophy also count toward free rewards."),
    items: [apparelCompletion, ...apparelSections.flatMap(section => section.items)],
  },
  {
    id: "white-tusk", category: "whiteTusk", kind: "reward",
    title: text("화이트 터스크 전문화 무기 스킨", "White Tusk Specialization Weapon Skins"),
    intro: text("콜드캐시 마지막 방의 보물 상자 4개에서 화이트 터스크 스킨이 나올 수 있어요. 유탄발사기는 게임 화면에서 확인했고, 나머지 5종은 공개된 외형을 기준으로 구분했어요. 각 스킨의 획득 확률은 공개되지 않았어요.",
      "White Tusk skins can drop from the four Treasury Caches at the end of Cold Cash. The grenade launcher skin has been seen in game. The other five are identified by their models, and individual drop rates are unknown."),
    items: whiteTuskSkins.map(([id, model, weaponName, specialization]) => item(
      "white-tusk-" + id, text(weaponName.ko + " 스킨", "White Tusk " + weaponName.en), specialization,
      id === "demolitionist"
        ? text("게임 내 표기 · White Tusk Demolitionist", "In-game name · White Tusk Demolitionist")
        : text("개별 획득 사례 미확인", "Individual drop unconfirmed"),
      { file: "white-tusk-" + id + ".webp", source: "skins", path: "signature-weapon-skins/black-tusk-security-" + model },
    )),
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
  {
    id: "treasury", category: "gear", kind: "reward",
    title: text("보물 상자 · 특급 무기 4종", "Treasury Caches · Four Exotic weapons"),
    intro: text("현상수배에서 얻은 보물 상자 열쇠로 여세요. 이번 이벤트 상자에서 직접 얻은 무기만 체크하세요. 무기별 확률은 미공개입니다.",
      "Use Treasury Cache Keys earned from bounties. Only check weapons you received from these event caches. Individual odds are undisclosed."),
    items: treasury.map(([id, name]) => item("treasury-" + id, name, text("확률 보상", "Chance drop"),
      text(`${name.ko} 전용 보물 상자에서 나올 수 있어요.`, `Open the Treasury Cache featuring ${name.en}.`),
      weapon(id === "ravenous" ? "the-ravenous" : id))),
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
    intro: text("위에서 수령한 장비는 자동으로 체크돼요. 자동 체크를 해제하려면 해당 보상의 수령 체크를 풀어주세요. 기존에 보유한 장비는 여기서 직접 체크할 수 있고, 보상 수령 수에는 더해지지 않아요.",
      "Claiming a weapon above marks it as owned. Uncheck the claim to remove the automatic check. Gear you mark here stays owned independently and does not count as a reward claim."),
    items: owned.map(([id, , name, detail]) => item("owned-" + id, name, text("보유 확인", "Ownership"), detail)),
  },
];
