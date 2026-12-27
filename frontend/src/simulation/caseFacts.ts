import type { CaseType, Point, ZoneId } from '../types/game'

interface Story {
  title: string
  summary: string
  location: ZoneId
  scene: Point
  stations: [ZoneId, ZoneId, ZoneId]
  sign: string
  motives: Record<string, string>
}

export const STORIES: Record<CaseType, Story> = {
  RELIC_THEFT: {
    title: '사라진 인장',
    summary: '시청 전시대에서 에코베일 인장이 사라졌습니다. 유리 덮개는 멀쩡합니다.',
    location: 'TOWN_HALL', scene: { x: 14, y: 6 }, stations: ['FORGE', 'PLAZA', 'LIBRARY'],
    sign: '깨진 봉인 왁스',
    motives: {
      npc_mara: '인장을 담보로 맡기면 여관 빚을 갚을 수 있을 줄 알았어요.',
      npc_dorin: '열쇠를 떠 달라던 이가 인장까지 가져오면 큰돈을 준다 했소.',
      npc_harin: '인장을 팔면 부두 투자로 빈 장부를 메울 수 있었어요.',
      npc_victor: '감정단이 인장을 다시 살펴보면 채권 가격을 부풀린 일이 드러날 터였소.',
      npc_soren: '순찰 중 잠든 날의 보고서에 뒤늦게 도장을 찍으려 했습니다.',
    },
  },
  POISONED_WELL: {
    title: '잠든 광장',
    summary: '중앙 광장 우물에서 수면 독초 성분이 나왔습니다. 물지게 끈에 낯선 천이 걸렸습니다.',
    location: 'PLAZA', scene: { x: 15, y: 16 }, stations: ['APOTHECARY', 'INN', 'TOWN_HALL'],
    sign: '찢긴 약초 봉투',
    motives: {
      npc_mara: '빚에 시달리다 보니 사람들이 여관 물을 사러 오면 좋겠다는 생각까지 했어요.',
      npc_ella: '허가 없이 모은 약초를 숨기다 우물에 흘리고도 모른 척했습니다.',
      npc_noah: '사람들이 광장에 몰린 사이 사라진 토지대장을 찾아보려 했습니다.',
      npc_victor: '인장 감정 문제로 열릴 주민 회의를 미루려 했소.',
      npc_harin: '회계 감사단이 마을에 들어오지 못하게 하려던 거였어요.',
      npc_soren: '야간에 제가 잠이 든 일을 우물물 탓으로 돌리려 했습니다.',
    },
  },
  FORGED_DEED: {
    title: '두 장의 땅문서',
    summary: '시청 금고 속 부두 토지문서의 필체가 바뀌었습니다. 토지대장과 대조할 시간이 얼마 없습니다.',
    location: 'TOWN_HALL', scene: { x: 18, y: 5 }, stations: ['LIBRARY', 'PLAZA', 'PIER'],
    sign: '옛 문서의 잘린 귀퉁이',
    motives: {
      npc_noah: '초대 토지대장을 잃은 사실이 드러날까 봐 사본을 원본처럼 꾸몄습니다.',
      npc_harin: '부두 지분을 늘려 투자 손실을 메우려고 했어요.',
      npc_victor: '마을 채권을 지키려면 부두의 소유권이 내게 있어야 했소.',
      npc_cedric: '내 이름으로 된 땅이면 밤에 거래해도 세금을 덜 낼 줄 알았지.',
      npc_dorin: '복제 열쇠 의뢰인이 땅문서만 바꿔 주면 공방 자리를 내준다 했소.',
    },
  },
  SABOTAGED_BOAT: {
    title: '안개 속의 파손',
    summary: '안개 부두에 묶어 둔 어선의 선체가 파손됐습니다. 잔교에 남은 자국이 어제 일을 말해 줍니다.',
    location: 'PIER', scene: { x: 13, y: 28 }, stations: ['FORGE', 'INN', 'PLAZA'],
    sign: '잘린 밧줄 끝',
    motives: {
      npc_cedric: '밤에 거래한 물건이 저 배에 있었어. 세관에 넘기고 싶지 않았지.',
      npc_dorin: '복제한 열쇠를 가져간 뱃사람이 달아나지 못하게 할 셈이었소.',
      npc_harin: '배가 못 뜨면 투자 감사도 미뤄질 거라 생각했어요.',
      npc_soren: '제가 잠든 사이 항구를 빠져나가던 배였습니다. 기록을 숨기려 했습니다.',
      npc_mara: '빚을 받으러 온 사람이 그 배를 타고 돌아가면 여관을 바로 넘겨야 했어요.',
    },
  },
}
