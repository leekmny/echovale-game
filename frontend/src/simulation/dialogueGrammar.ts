import { ZONES } from '../engine/mapData'
import type { EpisodicMemory, EvidenceNode, MysteryCase, Npc, ZoneId } from '../types/game'
import { ledgerKey, npcById, NPCS } from './npcBible'
import { recall } from './memoryGossip'

type Topic = 'alibi' | 'clue' | 'gossip' | 'secret'
export function clockText(minute: number) {
  const t = (Math.floor(minute) + 1440) % 1440
  return [Math.floor(t / 60), t % 60].map(n => String(n).padStart(2, '0')).join(':')
}

export function placeLine(npc: Npc, minute: number, place: ZoneId, partner?: string): string {
  const where = ZONES[place].name
  const who = partner ? npcById(partner).name + ' 씨와 함께 ' : ''
  const at = '어제 ' + clockText(minute) + '에 '
  const scene = where + '에 ' + who
  switch (npc.id) {
    case 'npc_mara': return at + '제가 어디 있었냐고요? ' + scene + '있었어요.'
    case 'npc_dorin': return at + scene + '있었소. 틀림없어.'
    case 'npc_ella': return at + scene + '있었습니다. 시각은 확실합니다.'
    case 'npc_cedric': return at + scene + '있었지. 내 기억이야 늘 쌩쌩하다고!'
    case 'npc_noah': return at + scene + '있었지요. 수첩에도 그렇게 적혀 있습니다.'
    case 'npc_harin': return at + scene + '있었어요. 제가 시간을 잘못 적을 리가요.'
    case 'npc_victor': return at + scene + '있었소. 내 말에 책임을 지겠소.'
    default: return at + scene + '있었습니다. 순찰 기록과 대조해 보십시오.'
  }
}

export function traceLine(npc: Npc, key: 'sole' | 'material', value: string) {
  const final = (value.charCodeAt(value.length - 1) - 0xac00) % 28 !== 0
  const subject = value + (final ? '이' : '가')
  const past = value + (final ? '이었' : '였')
  const noun = value + (final ? '이에요' : '예요')
  if (key === 'sole') {
    switch (npc.id) {
      case 'npc_mara': return '그날도 늘 신던 ' + value + ' 구두를 신었고요.'
      case 'npc_dorin': return '내 장화 밑창은 ' + value + '요.'
      case 'npc_ella': return '신발 밑창은 ' + value + '입니다.'
      case 'npc_cedric': return '내 장화는 뒤집어 보면 ' + value + '가 딱 보이지!'
      case 'npc_noah': return '제 구두는 ' + value + '로 등록돼 있습니다.'
      case 'npc_harin': return '그때 신었던 건 ' + value + ' 구두였어요.'
      case 'npc_victor': return '내 구두 밑창은 ' + value + '로 맞췄소.'
      default: return '당시 착용한 신발은 ' + value + ' 순찰화입니다.'
    }
  }
  switch (npc.id) {
    case 'npc_mara': return '제 소맷부리에 묻은 건 ' + noun + '. 아무리 빨아도 안 지워지네요.'
    case 'npc_dorin': return '내 소매엔 ' + subject + ' 묻었소. 일하다 보면 그래.'
    case 'npc_ella': return '소매에 남은 얼룩은 ' + value + '입니다. 가까이 보셔도 됩니다.'
    case 'npc_cedric': return '그 얼룩? ' + past + '지. 바닷물에도 안 지워지더라고!'
    case 'npc_noah': return '세탁소 장부에 남은 제 소매 얼룩의 종류는 ‘' + value + '’입니다.'
    case 'npc_harin': return '옷에 묻은 건 ' + past + '어요. 그게 왜 궁금하신 거죠?'
    case 'npc_victor': return '내 옷에 ' + subject + ' 묻어 있었소. 세탁소에도 그렇게 알렸소.'
    default: return '확인 결과 제 소매에 묻은 물질은 ' + value + '입니다.'
  }
}

const refusals: Record<string, string> = {
  npc_mara: '손님들 얘기라면 몰라도 제 사정은 좀 봐주세요.',
  npc_dorin: '그 얘긴 그만하오. 쇠가 다 식겠어.',
  npc_ella: '다른 분의 사정도 얽혀 있습니다. 말씀드리기 어렵습니다.',
  npc_cedric: '바다 밑에 가라앉힌 얘긴 건져 올리지 마.',
  npc_noah: '문서의 봉인을 풀 만한 근거가 아직 없습니다.',
  npc_harin: '장부 열람은 별도 신청이 필요해요. 정말이에요.',
  npc_victor: '촌장의 사적인 일까지 논할 자리는 아니오.',
  npc_soren: '현재 보고할 수 있는 사항은 여기까지입니다.',
}

const factLabels: Record<string, string> = {
  'scene:sole': '밑창 무늬', 'scene:material': '천에 묻은 흔적', 'scene:time': '종이 울린 시각',
}
const family = (key: string) => key.split(':').slice(0, 2).join(':')

const noGossip: Record<string, string> = {
  npc_mara: '여관 손님들 얘기가 다 달라서요. 확실한 게 생기면 알려 드릴게요.',
  npc_dorin: '들어온 소식은 없소.',
  npc_ella: '확인할 수 없는 이야기를 옮기기는 조심스럽습니다.',
  npc_cedric: '오늘은 고기만 잡았지, 소문은 하나도 못 건졌어.',
  npc_noah: '수첩을 다시 보아도 이 일에 관한 기록은 없군요.',
  npc_harin: '저도 들은 게 없어요. 다른 분께 물어보시겠어요?',
  npc_victor: '아직 내게 올라온 보고는 없소.',
  npc_soren: '순찰 중 특이 사항은 없었습니다.',
}

function memoryText(memory: EpisodicMemory) {
  const location = ZONES[memory.locationId as ZoneId].name
  const when = clockText(memory.timestampMin)
  const source = memory.source === 'GOSSIP' ? '전해 들은 얘기예요.' :
    memory.source === 'DIRECT_SOUND' ? '직접 들었어요.' : '제 눈으로 봤어요.'
  if (memory.factKey === 'village:visit' || memory.distortionFlags.includes('BLAME_SHIFT')) {
    return when + ' 무렵 ' + location + '에 ' + npcById(memory.subjectNpcId).name + ' 씨가 있었다고 해요.'
  }
  const key = family(memory.factKey)
  if (key === 'scene:time') return source + ' 어제 ' + when + '에 ' + location + '에서 종이 울렸어요.'
  const feature = key === 'scene:sole' ? 'sole' : 'material'
  const owners = NPCS.filter(n => ledgerKey(n, feature) === memory.factKey).map(n => n.name)
  const ending = (memory.factValue.charCodeAt(memory.factValue.length - 1) - 0xac00) % 28
  const register = feature === 'sole' ? '구두 수선 명부' : '세탁소 장부'
  return source + ' 어제 ' + when + ' 무렵 ' + location + '에서요. ' +
    (factLabels[key] ?? '기억에 남은 것') + ' 말이죠. ‘' + memory.factValue + (ending ? '’이라고' : '’라고') +
    ' 적어 뒀어요. ' + register + '에서 같은 항목을 찾아보니 ' + owners.join(', ') + ' 씨 이름이 나왔어요.'
}

export function memoryEvidence(memory: EpisodicMemory): EvidenceNode | null {
  if (!memory.id.startsWith('witness') || memory.strength < 0.15 || memory.distortionFlags.length ||
      !Object.hasOwn(factLabels, family(memory.factKey))) return null
  return {
    id: 'memory:' + memory.id, kind: 'TESTIMONY', title: '목격담 · ' + factLabels[family(memory.factKey)],
    summary: memoryText(memory), factKey: memory.factKey, factValue: memory.factValue, x: 0, y: 0,
  }
}

export function dialogueLine(
  npcId: string, topic: Topic, mystery: MysteryCase, composure = 100, memories: EpisodicMemory[] = [],
): string {
  const npc = npcById(npcId)
  if (topic === 'secret') {
    if (composure > 10) return refusals[npcId]
    if (npcId === mystery.culpritId) return '더는 숨기지 않겠습니다. 제가 그랬습니다. ' + mystery.motive
    return '비밀은 하나 있습니다. 제 기록을 보세요. ‘' + npc.secret + '’'
  }
  if (topic === 'gossip') {
    const memory = recall(memories)
    if (!memory) return noGossip[npcId]
    return memoryText(memory)
  }
  const record = mystery.statements.find(s => s.speakerNpcId === npcId && s.topic === topic)
  if (!record) return '그 대목은 잘 모르겠습니다.'
  return (composure < 60 ? '잠깐만요… ' : '') + record.text
}

export async function enhanceDialogue(npcId: string, baseLine: string, facts: string[]): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3500)
  try {
    const response = await fetch('/api/dialogue/enhance', {
      method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ npc_id: npcId, speech_style: npcById(npcId).speechStyle, base_line: baseLine, facts }),
    })
    if (!response.ok) return baseLine
    const result: unknown = await response.json()
    if (!result || typeof result !== 'object' || !('text' in result)) return baseLine
    const line = result.text
    if (typeof line !== 'string' || !line.trim() || line.length > 600 ||
        /범인|진범|범행|자백|정답|살인자|범죄자|npc_|[<>]/i.test(line) ||
        facts.some(fact => !line.includes(fact)) || NPCS.some(n => line.includes(n.name) && !baseLine.includes(n.name)) ||
        String(line.match(/\d+/g)) !== String(baseLine.match(/\d+/g))) return baseLine
    return line
  } catch {
    return baseLine
  } finally {
    clearTimeout(timer)
  }
}
