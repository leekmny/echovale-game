import {
  FolderOpen,
  CloudFog,
  CloudRain,
  Leaf,
  Sun,
  Moon,
  MessagesSquare,
  Search,
  Network,
  Gavel,
  Volume2,
  VolumeX,
  Pause,
  MapPin,
  X,
} from 'lucide-react'
import {
  clock,
  dayWeather,
  nameOf,
  objective,
  stop,
  tile,
  zoneName,
  type Game,
  type Speed,
} from '../play'
import { zoneAt } from '../engine/mapData'
export type Action = 'npc' | 'clue' | 'board' | 'accuse' | 'sound' | 'menu' | 'case'
const actions = [
  ['npc', '대화', 'E', MessagesSquare],
  ['clue', '조사', 'F', Search],
  ['board', '증거 보드', 'Tab', Network],
  ['accuse', '고발하기', 'G', Gavel],
  ['sound', '사운드', 'M', Volume2],
] as const
interface Props {
  game: Game
  speed: (s: Speed) => void
  active: boolean
  act: (a: Action) => void
  update: () => void
  notice: string
}
export default function HudOverlay({ game, speed, active, act, update, notice }: Props) {
  const night = game.clock % 1440 >= 1200 || game.clock % 1440 < 300
  const [Icon, weather] = (
    {
      CLEAR: [night ? Moon : Sun, '맑음'],
      RAIN: [CloudRain, '비'],
      FOG: [CloudFog, '안개'],
      AUTUMN_LEAVES: [Leaf, '낙엽'],
    } as const
  )[dayWeather(game)]
  return (
    <>
      <div className="hud">
        <div className="brand">
          <img src="/mark.svg" alt="" />
          EchoVale
          <button onClick={() => act('menu')} title="수사 기록">
            <FolderOpen />
            <span>수사 기록</span>
          </button>
        </div>
        <div className="clock">
          <span>Day {Math.floor(game.clock / 1440) + 1}</span>
          <time>{clock(game.clock)}</time>
          <span title={weather}>
            <Icon aria-label={weather} />
          </span>
        </div>
        <div className="speed">
          {([1, 2, 4, 0] as const).map((s) => (
            <button
              key={s}
              aria-pressed={game.speed === s}
              aria-label={s ? s + '배속' : '일시정지'}
              onClick={() => speed(s)}
            >
              {s ? s + '×' : <Pause />}
            </button>
          ))}
        </div>
        <button className="case" onClick={() => act('case')}>
          {game.mystery.title}
        </button>
      </div>
      <button className="count" onClick={() => act('board')}>
        <Search />
        단서 {game.collected.length}/4
      </button>
      <div className="bottom">
        <div className="where">
          <MapPin />
          {zoneName(zoneAt(tile(game.player)))}
        </div>
        <div className="tip" role="status">
          {notice ||
            (!game.speed
              ? '일시정지 · Space로 계속'
              : game.destination
                ? nameOf(game, game.destination) + ' 이동 중'
                : objective(game))}
          {game.destination && (
            <button
              aria-label="이동 중단"
              onClick={() => {
                stop(game)
                update()
              }}
            >
              <X />
            </button>
          )}
        </div>
        <div className="bar">
          {actions.map(([id, label, key, Icon]) => {
            const Glyph = id === 'sound' && !active ? VolumeX : Icon
            return (
              <button
                key={id}
                title={label + ' (' + key + ')'}
                aria-pressed={id === 'sound' ? active : undefined}
                onClick={() => act(id)}
              >
                <Glyph />
                <span>{label}</span>
                <kbd>{key}</kbd>
              </button>
            )
          })}
        </div>
        <small>WASD · 방향키 · 지도 클릭으로 이동</small>
      </div>
    </>
  )
}
