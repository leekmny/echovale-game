import { useEffect, useRef } from 'react'
import { PixelRenderer } from '../engine/pixelRenderer'
import { startLoop } from '../engine/loop'
import type { AudioSynth } from '../engine/audioSynth'
import { npcById } from '../simulation/npcBible'
import type { Point } from '../types/game'
import { dayWeather, distance, follow, step, type Game, type Event } from '../play'

interface Props {
  game: Game
  suspended: boolean
  synth: AudioSynth | null
  update: () => void
  arrive: (event: Event) => void
}
const moves = new Map<string, Point>([
  ['arrowup', { x: 0, y: -1 }],
  ['arrowdown', { x: 0, y: 1 }],
  ['arrowleft', { x: -1, y: 0 }],
  ['arrowright', { x: 1, y: 0 }],
  ['w', { x: 0, y: -1 }],
  ['s', { x: 0, y: 1 }],
  ['a', { x: -1, y: 0 }],
  ['d', { x: 1, y: 0 }],
])
export default function GameCanvas(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    mini = useRef<HTMLCanvasElement>(null)
  const live = useRef(props)
  live.current = props
  useEffect(() => {
    const world = canvas.current!,
      map = mini.current!
    const renderer = new PixelRenderer(world, map)
    const held = new Set<string>()
    function down(e: KeyboardEvent) {
      const k = e.key.toLowerCase()
      if (live.current.suspended || !moves.has(k) || e.ctrlKey || e.metaKey || e.altKey) return
      e.preventDefault()
      held.add(k)
    }
    function up(e: KeyboardEvent) {
      held.delete(e.key.toLowerCase())
    }
    function blur() {
      held.clear()
    }
    function click(e: PointerEvent) {
      if (live.current.suspended || e.button !== 0) return
      const { game, update } = live.current
      const p =
        e.currentTarget === map
          ? renderer.miniToTile(e.clientX, e.clientY)
          : renderer.screenToTile(e.clientX, e.clientY)
      const clue = game.mystery.clues.find((c) => !game.collected.includes(c.id) && distance(c, p) < 0.7)
      const npc = game.residents.find((n) => distance(n, p) < 0.86)
      const dest = clue
        ? { kind: 'clue' as const, id: clue.id }
        : npc
          ? { kind: 'npc' as const, id: npc.id }
          : { kind: 'tile' as const, point: p }
      follow(game, dest)
      update()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    world.addEventListener('pointerdown', click)
    map.addEventListener('pointerdown', click)
    let prev: Point = { x: 0, y: 0 },
      previous: Point[] = []
    let refreshIn = 0,
      stepIn = 0
    const dispose = startLoop(
      (dt) => {
        const { game, suspended, arrive, synth, update } = live.current
        if (suspended || document.hidden) {
          held.clear()
          return
        }
        prev = { ...game.player }
        previous = game.residents.map((n) => ({ x: n.x, y: n.y }))
        const direction = moves.get([...held].at(-1) ?? '')
        const event = step(game, dt, direction)
        if (event) {
          arrive(event)
          return
        }
        stepIn -= dt
        if (stepIn <= 0 && distance(prev, game.player) > 0.005) {
          synth?.play('step')
          stepIn = 0.25
        }
        refreshIn -= dt
        if (refreshIn <= 0) {
          synth?.setEnvironment(game.clock % 1440, dayWeather(game))
          refreshIn = 0.16
          update()
        }
      },
      (alpha) => {
        const { game, suspended } = live.current
        const player = { ...game.player, prev }
        const npcs = game.residents.map((n, i) => ({
          id: n.id,
          name: npcById(n.id).name,
          x: n.x,
          y: n.y,
          prev: previous[i] ?? { x: n.x, y: n.y },
        }))
        renderer.draw(
          {
            player,
            npcs,
            clues: game.mystery.clues.filter((c) => !game.collected.includes(c.id)),
            minute: game.clock % 1440,
            weather: dayWeather(game),
            target: game.tracked,
            path: game.path,
          },
          suspended ? 1 : alpha,
        )
      },
    )
    return () => {
      dispose()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      world.removeEventListener('pointerdown', click)
      map.removeEventListener('pointerdown', click)
    }
  }, [])
  return (
    <>
      <canvas
        className="world"
        aria-label="에코베일 마을. 이동할 곳이나 대상을 누르세요."
        ref={canvas}
      />
      <canvas
        className="map"
        aria-label="미니맵. 누른 지점으로 이동합니다."
        width={160}
        height={160}
        ref={mini}
      />
    </>
  )
}
