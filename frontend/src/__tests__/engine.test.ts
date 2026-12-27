import { expect, it } from 'vitest'
import { FIXED_DT, advance } from '../engine/loop'
import { darkness, indoorOpacity, roofAlpha } from '../engine/lighting'
import { hudShift } from '../engine/pixelRenderer'

it('백그라운드에서 돌아온 프레임은 15스텝 이내로 제한한다', () => {
  const steps: number[] = []
  const remainder = advance(0, 9, (dt) => steps.push(dt))
  expect(steps).toHaveLength(15)
  expect(steps[0]).toBe(1 / 60)
  expect(remainder).toBeCloseTo(0)
})
it('보간에 사용할 잔여 시간이 다음 프레임에서 유지된다', () => {
  let count = 0
  const next = advance(0, FIXED_DT * 0.8, () => count++)
  expect(count).toBe(0)
  expect(advance(next, FIXED_DT * 0.4, () => count++)).toBeCloseTo(FIXED_DT * 0.2)
  expect(count).toBe(1)
})
it('지붕을 220ms 동안 선형으로 걷고 다시 닫는다', () => {
  expect(roofAlpha(1, true, 110)).toBeCloseTo(0.56)
  expect(roofAlpha(1, true, 220)).toBeCloseTo(0.12)
  expect(roofAlpha(0.12, false, 220)).toBeCloseTo(1)
})
it('실내 인물과 단서는 닫힌 지붕에 가려지고 진입할 때만 나타난다', () => {
  expect(indoorOpacity(1)).toBe(0)
  expect(indoorOpacity(0.56)).toBeCloseTo(0.5)
  expect(indoorOpacity(0.12)).toBe(1)
})
it('부두 끝과 북쪽 숲에서도 플레이어가 조작창 뒤에 숨지 않는다', () => {
  expect(605 + hudShift(605, 620)).toBeLessThan(450)
  expect(40 + hudShift(40, 620)).toBeGreaterThan(170)
  expect(hudShift(560, 940)).toBe(0)
})
it('아침과 일몰의 어둡기는 시각에 따라 바뀐다', () => {
  expect([
    darkness(0),
    darkness(5 * 60),
    darkness(6 * 60),
    darkness(7 * 60),
    darkness(1050),
    darkness(1200),
  ]).toEqual([0.72, 0.72, 0.36, 0, 0, 0.72])
  expect(darkness(1125)).toBeCloseTo(0.175)
})
