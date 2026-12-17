import type { Division2Language } from "../event-guides";

type Text = Record<Division2Language, string>;
const text = (ko: string, en: string): Text => ({ ko, en });

export const categories = {
  all: text("전체 항목", "All items"),
  bounty: text("현상수배·프로젝트", "Bounties & projects"),
  boss: text("보스·설계도", "Bosses & schematics"),
  donation: text("접속·기부", "Login & donations"),
  apparel: text("의류 상자", "Apparel caches"),
  twitch: text("트위치 드롭스", "Twitch Drops"),
  gear: text("무기·장비 보유", "Weapons & gear"),
};

type Category = Exclude<keyof typeof categories, "all">;
type Kind = "bounty" | "task" | "reward" | "owned" | "related" | "optional";
type Picture = { file: string; source: "steam" | "campaign" | "weapons" };
export type Item = {
  id: string;
  name: Text;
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
  return { file: name + ".webp", source: "weapons" };
}

const donations: [number, Text, Picture?][] = [
  [10, text("요쿨 장화", "Jökull Boots")],
  [20, text("중첩 브로커", "Stack Broker"), weapon("stack")],
  [40, text("요쿨 장갑", "Jökull Gloves")],
  [60, text("슈라우드", "Shroud"), weapon("shroud")],
  [80, text("요쿨 머리 장식", "Jökull Headgear")],
  [100, text("슈라우드용 Polaris 스킨", "Polaris skin for Shroud")],
  [125, text("요쿨 바지", "Jökull Pants")],
  [150, text("중첩 브로커용 Ice Pack 스킨", "Ice Pack skin for Stack Broker")],
  [175, text("요쿨 조끼", "Jökull Vest")],
  [200, text("요쿨 셔츠", "Jökull Shirt")],
];

const treasury: [string, Text][] = [
  ["ravenous", text("탐식자", "Ravenous")],
  ["steel", text("스틸 앤 선즈 ACR", "Steel & Sons ACR")],
  ["vindicator", text("빈디케이터", "Vindicator")],
  ["prima", text("프리마돈나", "Prima Donna")],
];

const blizzard = text("Blizzard · 일반", "Blizzard · Standard");
const prototype = text("Blizzard · 프로토타입", "Blizzard · Prototype");
const owned: [string, Text, Text][] = [
  ...treasury.map(([id, name]): [string, Text, Text] =>
    [id, name, text("극광 현상수배 보물 상자에서 확률 획득", "Chance drop from a Polar Light Treasury Cache")]),
  ["stack", text("중첩 브로커", "Stack Broker"), text("개인 기부 20개 또는 헤이븐 장비 상자", "Donate 20 Polar Keys or open Gear Caches at Haven")],
  ["shroud", text("슈라우드", "Shroud"), text("개인 기부 60개", "Donate 60 Polar Keys")],
  ["enforcer", text("집행자", "Enforcer"), text("커뮤니티 2,000만 개 달성 및 해당 목표에 기부", "Contribute to the 20 million key community goal")],
  ["blizzard", blizzard, text("헤이븐 장비 상자에서 7%", "7% chance per Gear Cache at Haven")],
  ["blizzard-proto", prototype, text("헤이븐 장비 상자에서 1%", "1% chance per Gear Cache at Haven")],
];

const schematics: [string, Text, Text][] = [
  ["armor", text("방어도", "Armor"), text("요쿨", "Jökull")],
  ["weapon", text("무기 대미지", "Weapon Damage"), text("드리파", "Drífa")],
  ["skill", text("스킬 등급", "Skill Tier"), text("이벤트 보스", "Event bosses")],
];

const drops: [string, Text, Text, string][] = [
  ["polar-1", text("극광 팔 휘장 1", "Polar Arm Patch 1"), text("누적 30분", "30 minutes"), "polar1"],
  ["legacy", text("레거시 트위치 상자", "Legacy Twitch Cache"), text("누적 1시간", "1 hour"), "legacy"],
  ["polar-2", text("극광 팔 휘장 2", "Polar Arm Patch 2"), text("누적 2시간", "2 hours"), "polar2"],
  ["exotic", text("특급 상자", "Exotic Cache"), text("누적 3시간", "3 hours"), "exotic"],
  ["weapon", text("극광 무기 스킨", "Polar Light Weapon Skin"), text("누적 4시간", "4 hours"), "weapon"],
];

export const groups: Group[] = [
  {
    id: "bounties", category: "bounty", kind: "bounty",
    title: text("극광 현상수배 3단계", "Polar Light bounty chain"),
    intro: text("뉴욕에서 한파 추종자를 처치하세요. 월드 난이도가 높을수록 첫 현상수배가 나올 확률이 높아집니다. 연계 현상수배에서는 보물 상자 열쇠를 얻을 수 있어요.",
      "Defeat Freeze Followers in Lower Manhattan. Higher world difficulty improves your chance of finding the first bounty. Earn Treasury Cache Keys along the chain."),
    items: [
      item("bounty-1", text("Curious Spark", "Curious Spark"), text("첫 현상수배", "First bounty"),
        text("한파 추종자를 처치하거나 연휴 프로젝트를 마치면 받을 수 있어요.", "Find it on a Freeze Follower or complete a Holiday Project.")),
      item("bounty-2", text("2단계 현상수배", "Second bounty"), text("연계", "Follow-up"),
        text("Curious Spark를 완료하면 열려요.", "Complete Curious Spark to unlock this bounty.")),
      item("bounty-3", text("3단계 현상수배", "Third bounty"), text("마지막 단계", "Final bounty"),
        text("2단계를 마치면 열려요. 마지막 현상수배를 완료하면 보물 상자 4종을 열 수 있어요.", "Complete the second bounty, then finish the chain to access four Treasury Caches.")),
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
      text("완료하면 Curious Spark 현상수배를 받아요.", "Finish this project to receive a Curious Spark bounty."))),
  },
  {
    id: "bosses", category: "boss", kind: "reward",
    title: text("이벤트 보스·헌터 외형", "Event boss and Hunter cosmetics"),
    intro: text("로어 맨해튼 필드에서 드리파와 요쿨을 처치하면 극광 열쇠도 얻습니다. 강화 드리파의 야간 출현과 보상은 이벤트 방송 정리를 참고했어요.",
      "Drífa and Jökull also drop Polar Keys in the open world. The nighttime encounter and rewards for Drífa Unleashed come from the event stream recap."),
    items: [
      item("drifa-mask", text("드리파 마스크", "Drífa Mask"), text("드리파", "Drífa"),
        text("로어 맨해튼 필드에서 드리파를 처치하세요.", "Defeat Drífa in the Lower Manhattan open world.")),
      item("jokull-patch", text("요쿨 팔 휘장", "Jökull Arm Patch"), text("요쿨", "Jökull"),
        text("로어 맨해튼 필드에서 요쿨을 처치하세요.", "Defeat Jökull in the Lower Manhattan open world.")),
      item("unleashed-drone", text("극광 드론 시각 효과", "Polar Light Drone VFX"), text("강화 드리파", "Drífa Unleashed"),
        text("게임 내 밤에 시빅 센터에서 영웅 난이도로 혼자 도전하세요.", "Take on Drífa solo in Civic Center on Heroic at night in the game.")),
      item("unleashed-patch", text("극광 팔 휘장", "Polar Light Arm Patch"), text("강화 드리파", "Drífa Unleashed"),
        text("시빅 센터에서 영웅 난이도로 혼자 강화 드리파를 처치하세요.", "Defeat Drífa Unleashed solo on Heroic in Civic Center.")),
      item("hunter-mask", text("Coldblooded 헌터 마스크", "Coldblooded Hunter Mask"), text("신규 헌터", "New Hunter"),
        text("Coldblooded 헌터 처치 보상입니다. 정확한 소환 조건은 확인 중이에요.", "Defeat the Coldblooded Hunter. The exact spawn conditions are unconfirmed."),
        { file: "hunter.jpg", source: "steam" }),
    ],
  },
  {
    id: "schematics", category: "boss", kind: "reward",
    title: text("프로토타입 핵심 속성 설계도", "Prototype core attribute schematics"),
    intro: text("장비 세트용과 브랜드용이 따로 있어요. 6종 모두 고급 장비 설계도 상자와 이벤트 보스에게서 나올 수 있어요. 스킬 등급은 어느 보스가 주는지 공개되지 않았어요.",
      "Each core has separate Gear Set and Brand Set versions. All six can drop from Advanced Gear Schematic Caches or event bosses. The boss for Skill Tier is unspecified."),
    items: schematics.flatMap(([id, core, boss]) => [
      item(id + "-set", text(core.ko + " · 장비 세트용", core.en + " · Gear Set"), boss,
        text("프로토타입 장비 세트의 핵심 속성을 변경합니다.", "Changes the core attribute of a Prototype Gear Set piece.")),
      item(id + "-brand", text(core.ko + " · 브랜드용", core.en + " · Brand Set"), boss,
        text("프로토타입 브랜드 장비의 핵심 속성을 변경합니다.", "Changes the core attribute of a Prototype Brand Set piece.")),
    ]),
  },
  {
    id: "login", category: "donation", kind: "reward",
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
          text("이 기간에 접속한 요원에게 축제 종료 후 지급되는 휘장입니다.", "Agents who logged in during Survive Fest receive this patch after the festival.")),
        kind: "related",
      },
    ],
  },
  {
    id: "personal", category: "donation", kind: "reward",
    title: text("개인 열쇠 기부", "Personal donation milestones"),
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
      item("community-headgear", text("강화 요쿨 머리 장식", "Jökull Unleashed Headgear"), text("전체 500만 개", "5 million keys"),
        text("커뮤니티의 첫 기부 목표 달성 보상입니다.", "Unlocked at the first community milestone.")),
      item("community-trophy", text("강화 드리파 백팩 장식", "Drífa Unleashed VFX Backpack Trophy"), text("전체 1,000만 개", "10 million keys"),
        text("시각 효과가 적용된 백팩 장식입니다.", "A backpack trophy with a visual effect.")),
      item("community-enforcer", text("집행자", "Enforcer"), text("전체 2,000만 개", "20 million keys"),
        text("프로토타입으로 승급할 수 없는 네임드 산탄총입니다.", "A Named Shotgun that cannot be upgraded to Prototype."), weapon("enforcer")),
    ],
  },
  {
    id: "apparel", category: "apparel", kind: "reward",
    title: text("의류 상자 42종", "Apparel Cache collection"),
    intro: text("극광 열쇠 1개로 중복 없이 외형 1종을 얻어요. Calor, Antifreeze, Nightfighter, Lowlight, Snow Carnival 의상과 무기 스킨, 장비 염색이 포함돼요.",
      "Each Polar Key gives a new item. Collect Calor, Antifreeze, Nightfighter, Lowlight and Snow Carnival apparel, weapon skins and gear dyes."),
    items: [
      item("frosty-krampus", text("Frosty Krampus 마스크", "Frosty Krampus Mask"), text("의류 상자", "Apparel Cache"),
        text("의류 상자 42종 중 하나입니다.", "One of the 42 items in the collection.")),
      item("apparel-trophy", text("드리파 백팩 장식", "Drífa Backpack Trophy"), text("42종 수집", "Collect all 42"),
        text("42종을 모두 모은 뒤 장식을 받으면 체크하세요.", "Check this after collecting all 42 items and claiming the trophy.")),
    ],
  },
  {
    id: "paid", category: "apparel", kind: "optional",
    title: text("별도 구매 외형", "Optional purchase"),
    intro: text("유료 외형은 극광 무료 보상 집계에서 제외됩니다.", "Paid cosmetics are excluded from the free reward total."),
    items: [
      item("brumal", text("Brumal 마스크", "Brumal Mask"), text("유료 상품", "Paid bundle"),
        text("프리미엄 크레디트 2,600개를 포함한 1회 구매 상품입니다.", "Included in a one-time offer with 2,600 Premium Credits.")),
    ],
  },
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
    id: "treasury", category: "gear", kind: "reward",
    title: text("보물 상자 · 특급 무기 4종", "Treasury Caches · Four Exotic weapons"),
    intro: text("현상수배에서 얻은 보물 상자 열쇠로 여세요. 이번 이벤트 상자에서 직접 얻은 무기만 체크하세요. 무기별 확률은 미공개입니다.",
      "Use Treasury Cache Keys earned from bounties. Only check weapons you received from these event caches. Individual odds are undisclosed."),
    items: treasury.map(([id, name]) => item("treasury-" + id, name, text("확률 보상", "Chance drop"),
      text(`${name.en} 전용 보물 상자에서 나올 수 있어요.`, `Open the Treasury Cache featuring ${name.en}.`),
      id === "ravenous" ? undefined : weapon(id))),
  },
  {
    id: "gear-cache", category: "gear", kind: "reward",
    title: text("헤이븐 장비 상자 · Blizzard", "Haven Gear Cache · Blizzard"),
    intro: text("Blizzard는 SRS A1 기반 네임드 지정사수소총입니다. 조준으로 적에게 징표를 붙이고 표시된 적들에게 피해를 나눠 줍니다.",
      "Blizzard is a Named SRS A1 Marksman Rifle. Aim to mark enemies and spread damage across marked targets."),
    items: [
      item("blizzard", blizzard, text("상자당 7%", "7% per cache"), text("헤이븐 이벤트 상인의 장비 상자에서 획득합니다.", "Open Gear Caches at the Haven event vendor."), weapon("blizzard")),
      item("blizzard-proto", prototype, text("상자당 1%", "1% per cache"), text("헤이븐 장비 상자에서 획득합니다. 이미지는 기본 외형입니다.", "Open Gear Caches at Haven. The image shows the standard version."), weapon("blizzard")),
    ],
  },
  {
    id: "owned", category: "gear", kind: "owned",
    title: text("주요 장비 보유", "Gear owned"),
    intro: text("이벤트 전에 얻은 장비도 체크하세요. 이곳에서 체크한 장비는 극광 보상 수령 수에 더해지지 않습니다.",
      "Include gear you already owned before the event. These checks are separate from Polar Light claims."),
    items: owned.map(([id, name, detail]) => item("owned-" + id, name, text("보유 확인", "Ownership"), detail)),
  },
];
