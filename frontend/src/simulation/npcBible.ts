import type { Npc, ZoneId } from "../types/game"

export const soleTypes = ['반달무늬', '세모무늬']
export const materials = ['황동 가루', '검은 기름', '푸른 잉크']

// Each workshop ledger entry covers several owners. Only a statement about
// a member of that group can be contradicted by the corresponding evidence.
export function ledgerKey(npc: Npc, feature: 'sole' | 'material') {
  const catalog = feature === 'sole' ? soleTypes : materials
  return 'scene:' + feature + ':' + catalog.indexOf(npc[feature])
}

export const NPCS: Npc[] = [
  {
    id: "npc_mara", name: "마라", job: "여관 주인",
    personality: { honesty: 72, curiosity: 85, sociability: 92, caution: 55, greed: 35 },
    home: "COTTAGE_1", work: "INN", speechStyle: "다정하고 수다스러운 해요체",
    secret: "여관 부채를 갚으려 세무 장부를 일부 누락함", schedule: [[0, "COTTAGE_1"], [6, "INN"], [11, "PLAZA"], [13, "INN"], [22, "COTTAGE_1"]],
    sole: soleTypes[0], material: materials[0],
  },
  {
    id: "npc_dorin", name: "도린", job: "대장장이",
    personality: { honesty: 80, curiosity: 35, sociability: 40, caution: 70, greed: 25 },
    home: "COTTAGE_2", work: "FORGE", speechStyle: "무뚝뚝하고 짧은 하오체/반말 혼합",
    secret: "시청 금고 열쇠 복제 의뢰를 익명으로 받은 적 있음", schedule: [[0, "COTTAGE_2"], [6, "FORGE"], [12, "INN"], [13, "FORGE"], [19, "INN"], [21, "COTTAGE_2"]],
    sole: soleTypes[0], material: materials[1],
  },
  {
    id: "npc_ella", name: "엘라", job: "약초상",
    personality: { honesty: 65, curiosity: 78, sociability: 50, caution: 82, greed: 40 },
    home: "COTTAGE_3", work: "APOTHECARY", speechStyle: "차분하고 조심스러운 합쇼체",
    secret: "희귀 마취 약초를 숲 외곽에서 무허가 채집함", schedule: [[0, "COTTAGE_3"], [6, "WOODS"], [8, "APOTHECARY"], [15, "PLAZA"], [17, "APOTHECARY"], [20, "COTTAGE_3"]],
    sole: soleTypes[1], material: materials[2],
  },
  {
    id: "npc_cedric", name: "세드릭", job: "어부",
    personality: { honesty: 58, curiosity: 45, sociability: 62, caution: 60, greed: 68 },
    home: "COTTAGE_4", work: "PIER", speechStyle: "호탕하고 직설적인 구어체",
    secret: "야간에 항만세를 피해 외지 상인과 물물교환함", schedule: [[0, "COTTAGE_4"], [5, "PIER"], [12, "INN"], [14, "PIER"], [18, "INN"], [21, "COTTAGE_4"]],
    sole: soleTypes[1], material: materials[1],
  },
  {
    id: "npc_noah", name: "노아", job: "기록관",
    personality: { honesty: 88, curiosity: 95, sociability: 45, caution: 75, greed: 20 },
    home: "COTTAGE_5", work: "LIBRARY", speechStyle: "학구적이고 정확한 문어체",
    secret: "마을 초대 토지대장의 원본 분실 사실을 숨김", schedule: [[0, "COTTAGE_5"], [7, "LIBRARY"], [12, "PLAZA"], [13, "LIBRARY"], [18, "TOWN_HALL"], [20, "COTTAGE_5"]],
    sole: soleTypes[0], material: materials[2],
  },
  {
    id: "npc_harin", name: "하린", job: "회계 서기",
    personality: { honesty: 48, curiosity: 60, sociability: 68, caution: 85, greed: 82 },
    home: "COTTAGE_6", work: "TOWN_HALL", speechStyle: "예의 바르지만 방어적인 존댓말",
    secret: "부두 개발 투자 실패로 공금 횡령 위기에 몰림", schedule: [[0, "COTTAGE_6"], [7, "TOWN_HALL"], [12, "INN"], [13, "TOWN_HALL"], [18, "PIER"], [20, "COTTAGE_6"]],
    sole: soleTypes[1], material: materials[0],
  },
  {
    id: "npc_victor", name: "빅터", job: "촌장",
    personality: { honesty: 55, curiosity: 50, sociability: 80, caution: 90, greed: 70 },
    home: "TOWN_HALL", work: "TOWN_HALL", speechStyle: "권위적이고 격식 있는 합쇼체",
    secret: "유물 감정가를 부풀려 마을 채권을 발행함", schedule: [[0, "TOWN_HALL"], [7, "PLAZA"], [10, "TOWN_HALL"], [16, "LIBRARY"], [18, "INN"], [21, "TOWN_HALL"]],
    sole: soleTypes[0], material: materials[0],
  },
  {
    id: "npc_soren", name: "소렌", job: "순찰대원",
    personality: { honesty: 85, curiosity: 72, sociability: 58, caution: 88, greed: 15 },
    home: "TOWN_HALL", work: "PLAZA", speechStyle: "단정하고 보고서식의 경어체",
    secret: "지난 주 야간 순찰 중 잠들어 보고서를 조작함", schedule: [[0, "PLAZA"], [4, "TOWN_HALL"], [9, "PIER"], [12, "INN"], [14, "PLAZA"], [18, "WOODS"], [21, "PLAZA"]],
    sole: soleTypes[1], material: materials[1],
  },
]

const relations = [
  [0, 35, 40, 30, 25, -15, 10, 45],
  [30, 0, 20, 40, 15, -30, -25, 35],
  [45, 15, 0, 10, 55, 5, -20, 20],
  [35, 45, 10, 0, -10, -45, -35, -15],
  [20, 10, 60, -5, 0, 15, -40, 30],
  [-10, -25, 5, -40, 20, 0, 50, -20],
  [15, -20, -15, -30, -35, 45, 0, 25],
  [40, 30, 25, -10, 35, -15, 20, 0],
]

function index(id: string) {
  const i = NPCS.findIndex(n => n.id === id)
  if (i < 0) throw new RangeError('등록되지 않은 주민입니다.')
  return i
}

export const npcById = (id: string): Npc => NPCS[index(id)]
export const affinity = (from: string, to: string): number => relations[index(from)][index(to)]

export function scheduledZone(id: string, minute: number): ZoneId {
  const hour = (((minute % 1440) + 1440) % 1440) / 60
  const slots = npcById(id).schedule
  for (let i = slots.length - 1; i >= 0; i--) {
    if (hour >= slots[i][0]) return slots[i][1]
  }
  return slots[0][1]
}
