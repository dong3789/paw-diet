import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const KEY = 'daengnyang-diet:v1'
const SHOTS = 'screenshots'
mkdirSync(SHOTS, { recursive: true })

type Cell = { id: string; chain: string; level: number } | null
type State = {
  bowls: number
  energy: number
  stage: { index: number; startWeight: number; targetWeight: number }
  weights: { day: string; kg: number }[]
  gates: { kind: string; bowls: number }[]
  village: { rows: number; tiles: { type: string; x: number; y: number }[]; bonusStage: number }
  merge: { board: Cell[]; orders: { id: string; chain: string; level: number; count: number; bowls: number }[]; delivered: number }
  today: { quests: Record<string, boolean> }
  pet: { species: 'dog' | 'cat'; startWeight: number; targetWeight: number }
}

async function state(page: Page): Promise<State> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), KEY)
}

async function onboard(page: Page, species: 'dog' | 'cat') {
  await page.goto('/')
  await page.getByTestId(`species-${species}`).click()
  await page.getByTestId('fill-example').click()
  await page.getByTestId('onboard-next').click()
  await page.getByTestId('onboard-next').click()
  await page.getByTestId('onboard-submit').click()
  await expect(page.getByTestId('village-grid')).toBeVisible()
}

async function mergeOnce(page: Page): Promise<boolean> {
  const s = await state(page)
  const board = s.merge.board
  for (let i = 0; i < board.length; i += 1) {
    const a = board[i]
    if (!a || a.level >= 4) continue
    for (let j = i + 1; j < board.length; j += 1) {
      const b = board[j]
      if (b && b.chain === a.chain && b.level === a.level) {
        await page.getByTestId(`mcell-${i}`).click()
        await page.getByTestId(`mcell-${j}`).click()
        return true
      }
    }
  }
  return false
}

/** 생산기로 재료를 모으고 합쳐서 원하는 체인·단계 아이템을 만든다. */
async function craft(page: Page, chain: string, level: number, count: number) {
  for (let guard = 0; guard < 300; guard += 1) {
    const s = await state(page)
    const have = s.merge.board.filter((c) => c && c.chain === chain && c.level === level).length
    if (have >= count) return
    const pair = await mergeOnce(page)
    if (pair) continue
    const gen = page.getByTestId(`gen-${chain}`)
    if (await gen.isEnabled()) {
      await gen.click()
    } else {
      await page.waitForTimeout(300)
    }
  }
  throw new Error(`${chain} Lv${level} 아이템을 만들지 못했어요`)
}

async function buyTile(page: Page, type: string, x: number, y: number) {
  await page.getByTestId('open-shop').click()
  await page.getByTestId(`shop-${type}`).click()
  await page.getByTestId(`cell-${x}-${y}`).click()
  await expect(page.getByTestId(`tile-${x}-${y}`)).toBeVisible()
}

test('강아지: 온보딩 → merge 제작·납품 → 타일 구매·길 연결 → 퀘스트 → 황금 관문 → 재접속 유지', async ({ page }) => {
  await onboard(page, 'dog')
  let s = await state(page)
  expect(s.pet.species).toBe('dog')
  expect(s.bowls).toBe(50)
  expect(s.stage.targetWeight).toBe(26.5) // 27.0kg에서 단계 폭 0.5kg
  await page.screenshot({ path: `${SHOTS}/01-village-start.png` })

  // merge: 첫 주문에 필요한 아이템 만들고 납품
  await page.getByTestId('tab-merge').click()
  const order = s.merge.orders[0]
  const beforeOrder = s.bowls
  await craft(page, order.chain, order.level, order.count)
  await page.getByTestId('order-deliver').first().click()
  await expect.poll(async () => (await state(page)).bowls).toBeGreaterThan(beforeOrder)
  s = await state(page)
  expect(s.merge.delivered).toBe(1)
  await page.screenshot({ path: `${SHOTS}/02-merge-played.png` })

  // 오늘 퀘스트 5개
  await page.getByTestId('tab-today').click()
  for (const id of ['weigh-food', 'snack-budget', 'walk', 'water', 'family-check']) {
    await page.getByTestId(`quest-${id}`).click()
  }
  s = await state(page)
  expect(Object.values(s.today.quests).filter(Boolean)).toHaveLength(5)
  await page.screenshot({ path: `${SHOTS}/03-today-quests.png` })

  // 마을: 꽃 1 + 산책길 4칸(개집↔공원) → 길 연결 보너스
  await page.getByTestId('tab-village').click()
  await buyTile(page, 'flower', 0, 1)
  for (const x of [1, 2, 3, 4]) await buyTile(page, 'path', x, 0)
  s = await state(page)
  expect(s.village.tiles.filter((t) => t.type === 'path')).toHaveLength(4)
  const beforeBonus = s.bowls
  await page.getByTestId('length-bonus').click()
  await expect.poll(async () => (await state(page)).bowls).toBe(beforeBonus + 30)

  // 7일 뒤 체중 관문: 26.5kg 도달 → 황금 관문
  await page.getByTestId('tab-log').click()
  await page.getByTestId('toggle-tools').click()
  await page.getByTestId('advance-7').click()
  await page.getByTestId('weight-input').fill('26.5')
  await page.getByTestId('weight-save').click()
  await page.getByTestId('open-gate').click()
  await page.getByTestId('gate-submit').click()
  await page.getByTestId('gate-pass').click()
  await expect(page.getByTestId('gate-result')).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/04-gate-gold.png` })
  await page.getByRole('button', { name: '마을 구경하러 가기' }).click()

  s = await state(page)
  expect(s.gates).toHaveLength(1)
  expect(s.gates[0].kind).toBe('achieve')
  expect(s.village.rows).toBe(8)

  // 새로고침 후에도 유지
  const bowlsAfterGate = s.bowls
  await page.reload()
  await expect(page.getByTestId('village-grid')).toBeVisible()
  s = await state(page)
  expect(s.bowls).toBe(bowlsAfterGate)
  expect(s.gates).toHaveLength(1)
  await page.screenshot({ path: `${SHOTS}/05-village-expanded.png` })
})

test('체중 관문 3갈래: 유지(점검 퀘스트 2개) · 증가(원인 찾기) · 급격 감량 경고', async ({ page }) => {
  await onboard(page, 'dog')
  await page.getByTestId('tab-log').click()

  const gate = async (kg: string) => {
    if (!(await page.getByTestId('advance-7').isVisible())) await page.getByTestId('toggle-tools').click()
    await page.getByTestId('advance-7').click()
    await page.getByTestId('open-gate').click()
    await page.getByTestId('gate-weight').fill(kg)
    await page.getByTestId('gate-submit').click()
  }

  // 유지: 26.5 < 26.9 ≤ 27.0 + 0.1 → 점검 퀘스트 2개
  await gate('26.9')
  await expect(page.getByTestId('gate-pass')).toBeDisabled()
  await page.getByRole('button', { name: '지난주 간식 기록 확인하기' }).click()
  await page.getByRole('button', { name: '사료량 다시 계산하기' }).click()
  await expect(page.getByTestId('gate-pass')).toBeEnabled()
  await page.getByTestId('gate-pass').click()
  await expect(page.getByTestId('gate-result')).toBeVisible()
  await page.getByRole('button', { name: '마을 구경하러 가기' }).click()
  let s = await state(page)
  expect(s.gates[0].kind).toBe('maintain')

  // 증가: 다음 단계 26.9 → 26.4, 27.1kg이면 허용 오차(0.1kg)를 넘는 증가 갈래
  await gate('27.1')
  await page.getByRole('button', { name: '간식이 늘었는지 체크하기' }).click()
  await page.getByTestId('gate-pass').click()
  await expect(page.getByTestId('gate-result')).toBeVisible()
  await page.getByRole('button', { name: '마을 구경하러 가기' }).click()
  s = await state(page)
  expect(s.gates[1].kind).toBe('increase')

  // 급격 감량: 27.1 → 25.9는 4.4% 감소 → 경고, 추가 보상 없음
  await gate('25.9')
  await expect(page.getByText('조금 빠르게 줄었어요')).toBeVisible()
  await page.getByTestId('gate-pass').click()
  await expect(page.getByTestId('gate-result')).toBeVisible()
  s = await state(page)
  expect(s.gates[2].kind).toBe('rapid')
  expect(s.gates[2].bowls).toBe(0)
  await page.screenshot({ path: `${SHOTS}/06-gate-rapid-warning.png` })
})

test('고양이: 온보딩 분기 · 안전 문구 · 단계 폭 · 관문 날짜 전 잠금', async ({ page }) => {
  await onboard(page, 'cat')
  const s = await state(page)
  expect(s.pet.species).toBe('cat')
  // 4.6kg 목표의 0.75% → 0.05kg 단계
  expect(s.stage.targetWeight).toBe(5.15)
  expect(s.stage.startWeight).toBe(5.2)

  await page.getByTestId('tab-today').click()
  await expect(page.getByText(/지방간/).first()).toBeVisible()
  // 4.6kg RER ≈ 70 × 4.6^0.75 ≈ 220kcal
  await expect(page.getByText('220kcal')).toBeVisible()
  await page.screenshot({ path: `${SHOTS}/07-cat-today.png` })

  await page.getByTestId('tab-log').click()
  await expect(page.getByTestId('open-gate')).toBeDisabled()
  await page.getByTestId('weight-input').fill('5.15')
  await page.getByTestId('weight-save').click()
  await expect.poll(async () => (await state(page)).weights[0].kg).toBe(5.15)
})
