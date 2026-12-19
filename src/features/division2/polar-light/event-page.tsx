import { EventHeader } from "../event-header";
import { TerminalWindow } from "@/components/terminal-window";
import { shell } from "@/data/shell";
import { pageMetadata } from "@/lib/site";
import { division2Paths, polarLightGuide as guide, type Division2Language } from "../event-guides";
import common from "../red-moon/red-moon.module.css";
import styles from "./polar-light.module.css";
import { PolarLightChecklist } from "./reward-checklist";
import { sources } from "./sources";

const copy = {
  ko: {
    title: "디비전 2 극광 겨울 이벤트 보상 체크리스트",
    parent: "디비전2", checklist: "보상 체크리스트",
    intro: "레벨 40부터 뉴욕 로어 맨해튼에서 참여하세요. 이벤트 기간에는 뉴욕의 지배자 확장팩을 무료로 이용할 수 있어요.",
    dates: "메인 이벤트", drops: "Twitch 드롭스 · 한국시간", projects: "연휴 프로젝트",
    start: "2026.12.17", end: "2027.01.07", dropsPeriod: "12.18 00:00 – 12.24 23:59",
    projectsPeriod: "12.24부터 매일 1개씩 총 5개",
    expiry: "정확한 종료 시각은 미공개입니다. 극광 열쇠와 보물 상자 열쇠는 이벤트 종료 전에 사용하세요.",
    help: "열쇠 사용법과 상자 확률", references: "참고 자료와 이미지 출처",
    tips: [
      "현상수배 밖에서 한파 추종자와 이벤트 보스를 처치해 극광 열쇠를 모으세요. 헤이븐에서 의류·장비 상자를 열거나 커뮤니티 상자에 기부할 수 있습니다.",
      "냉각 장치 20개와 일일 열쇠 획득 보너스는 매일 한국시간 오후 5시에 초기화됩니다. 프리미엄 크레디트로 구매한 의류 열쇠의 미사용분은 종료 후 크레디트로 돌아옵니다.",
      "장비 상자에서 시즌 특급은 25%, 특별 네임드는 20%, 시즌 네임드는 30%입니다. 렉싱턴 등 개별 장비의 확률은 공개되지 않았습니다.",
      "장비 상자에서 일반 블리자드가 나올 확률은 7%, 프로토타입 블리자드는 1%입니다. 프로토타입 장비 세트 1%, 프로토타입 시즌 네임드 1%, 장비 모듈 10%, 스킬 모듈 5%입니다.",
      "보물 상자에는 일반 특급, 에이스 & 에이트 프로토타입, 과거 겨울 외형, 화이트 터스크 전문화 무기 스킨, 드론 시각 효과와 팔 휘장도 나올 수 있어요.",
    ],
    links: {
      event: "Ubisoft 극광 공지", festival: "서바이벌 축제 접속 보상", stream: "이벤트 방송 정리", twitch: "Ubisoft 드롭스 안내",
      campaign: "트위치 일정·이미지", steam: "Steam 공식 이미지", weapons: "무기 외형 · SHD Intel", skins: "의상·스킨 외형 · SHD Intel",
      expedition: "원정 휘장 · 디비전 공식 계정", mask: "겨울의 마스크 팩 · Ubisoft", hunter: "헌터 보상 공략 · Gamerch",
      schematics: "설계도 이름과 획득처 · dognuttzz", bounty: "현상수배 진행 후기", bountyFinal: "최종 현상수배 후기",
      bountyGuide: "냉각 장치 20곳 위치와 현상수배 3단계 · CIX Gaming", coldbloodedPatch: "냉혈한 휘장 획득 화면",
      cacheReport: "보물 상자 열쇠 사용 사례",
      whiteTusk: "화이트 터스크 유탄발사기 스킨 착용 화면", drone: "보물 상자 드론 효과 획득 후기", schematicIssue: "핵심 속성 설계도 오류 제보",
    },
    credit: "팬이 만든 비공식 가이드입니다. 게임에서 한국어 이름을 확인하지 못한 의상·무기와 현상수배는 영문을 읽은 이름이나 국내 이용자 표현을 사용했어요. 게임 이미지와 상표의 권리는 각 권리자에게 있습니다.",
  },
  en: {
    title: "The Division 2: Polar Light Winter Event Reward Checklist",
    parent: "The Division 2", checklist: "Reward checklist",
    intro: "Join the event in Lower Manhattan with a level 40 agent. Warlords of New York is free to play during the event.",
    dates: "Main event", drops: "Twitch Drops · KST", projects: "Holiday Projects",
    start: "Dec 17, 2026", end: "Jan 7, 2027", dropsPeriod: "Dec 18 00:00 – Dec 24 23:59",
    projectsPeriod: "One per day from Dec 24, five in total",
    expiry: "The exact end time is unconfirmed. Use all Polar Keys and Treasury Cache Keys before the event ends.",
    help: "Keys and cache drop rates", references: "Sources and artwork",
    tips: [
      "Defeat Freeze Followers and event bosses outside bounties to earn Polar Keys. Use them at Haven to open Apparel or Gear Caches, or donate through the Community Cache.",
      "All 20 Polarizers and the daily key boost reset at 08:00 UTC. Unspent Polar Apparel Keys bought with Premium Credits convert back to credits when the event ends.",
      "Gear Cache odds are 25% for seasonal Exotics, 20% for special Named items and 30% for seasonal Named items. Individual odds for weapons such as Lexington are undisclosed.",
      "Other Gear Cache drops include Blizzard (7%), Prototype Blizzard (1%), Prototype Gear Sets (1%), Prototype seasonal Named items (1%), Gear Mods (10%) and Skill Mods (5%).",
      "Treasury Caches can also contain general Exotics, Prototype Aces & Eights gear, returning winter cosmetics, White Tusk specialization weapon skins, Drone VFX and arm patches.",
    ],
    links: {
      event: "Ubisoft event announcement", festival: "Survive Fest login reward", stream: "Event stream recap", twitch: "Ubisoft Twitch Drops guide",
      campaign: "Twitch campaign and images", steam: "Official Steam artwork", weapons: "Weapon renders · SHD Intel", skins: "Cosmetic renders · SHD Intel",
      expedition: "Expedition Patch · The Division", mask: "Brumal Mask Pack · Ubisoft Korea", hunter: "Hunter reward guide · Gamerch",
      schematics: "Prototype schematic sources · dognuttzz", bounty: "Bounty chain report (Korean)", bountyFinal: "Final bounty report (Korean)",
      bountyGuide: "All 20 Polarizer locations and the bounty chain · CIX Gaming", coldbloodedPatch: "Coldblooded patch screenshot",
      cacheReport: "Treasury Cache Key report",
      whiteTusk: "White Tusk Demolitionist screenshot", drone: "Drone effect from a Treasury Cache", schematicIssue: "Core schematic issue reports",
    },
    credit: "An unofficial fan guide. Game artwork and trademarks belong to their respective owners.",
  },
};

export function polarLightMetadata(language: Division2Language) {
  return pageMetadata(copy[language].title, guide.description[language], guide.paths[language]);
}

export function PolarLightPage({ language }: { language: Division2Language }) {
  const text = copy[language];
  const path = guide.paths[language];
  return (
    <article className={`${common.page} ${styles.page}`} lang={language} aria-labelledby="polar-title">
      <TerminalWindow title={path} bodyClassName={common.session} parentLink={{ href: division2Paths[language], label: text.parent }}>
        <p className={common.command} aria-hidden="true"><span>{shell.user}:~{shell.division2}/{guide.directory}$</span><code lang="en">cat rewards</code></p>
        <EventHeader language={language} path={path} titleId="polar-title"
          title={guide.title[language]} subtitle={text.checklist} intro={text.intro} announcement={sources.event}
          startsOn={guide.startsOn} endsOn={guide.endsOn} dateNote={text.expiry} scheduleClassName={styles.schedule}>
          <div>
            <dt>{text.dates}</dt>
            <dd><time dateTime={guide.startsOn}>{text.start}</time> — <time dateTime={guide.endsOn}>{text.end}</time></dd>
          </div>
          <div><dt>{text.drops}</dt><dd>{text.dropsPeriod}</dd></div>
          <div><dt>{text.projects}</dt><dd>{text.projectsPeriod}</dd></div>
        </EventHeader>
        <PolarLightChecklist language={language} />
        <footer className={common.sources}>
          <details>
            <summary>{text.help}</summary>
            <ul>{text.tips.map(tip => <li key={tip}>{tip}</li>)}</ul>
          </details>
          <details>
            <summary>{text.references}</summary>
            <ul>
              {(Object.keys(text.links) as (keyof typeof text.links)[]).map(key =>
                <li key={key}><a href={sources[key]} target="_blank" rel="noopener noreferrer">{text.links[key]} ↗</a></li>)}
            </ul>
          </details>
          <p>{text.credit}</p>
        </footer>
      </TerminalWindow>
    </article>
  );
}
