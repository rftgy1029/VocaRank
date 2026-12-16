import { expect, test, type Page } from '@playwright/test'
import type { Progress } from '../src/domain/model'

const key = 'vocarank.final.v1'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const saved = async (page: Page): Promise<Progress> =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), key)

test('keeps the selected quiz tier separate from each word tier on resume', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  await page.getByRole('button', { name: /마스터/ }).click()
  await button(page, '전체 (1,000)').click()
  await button(page, '퀴즈 시작').click()
  await page.locator('.answer').first().waitFor()
  await button(page, '나가기').click()
  await page.getByRole('button', { name: /브론즈/ }).click()
  const progress = await saved(page)
  // Put a gold word and a silver word first in the saved, shuffled round.
  const list = progress.round!.list
  const first = [439, 0].map((id) => list.find((q) => q.id === id)!)
  progress.round!.list = [...first, ...list.filter((q) => !first.includes(q))]
  await page.evaluate(([k, data]) => localStorage.setItem(k, data), [key, JSON.stringify(progress)])
  await page.reload()
  await button(page, '이어 풀기').click()
  await expect(page.locator('.gamebar')).toContainText('마스터 퀴즈')
  await expect(page.locator('.gamebar .rank')).toHaveAttribute('src', /badges\/4\.svg$/)
  await expect(page.locator('.question')).toContainText('골드 단어')
  await expect(page.locator('.question')).toContainText('뜻 맞히기')
  await page.keyboard.press('1')
  await button(page, '다음 문제').click()
  await expect(page.locator('.gamebar')).toContainText('마스터 퀴즈')
  await expect(page.locator('.question')).toContainText('실버 단어')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
})

test('answer, pause, reload and finish a retry with keyboard controls', async ({ page }) => {
  await page.goto('/')
  await button(page, '효과음 끄기').click()
  await button(page, '퀴즈 시작').click()
  await expect(page.locator('.answer')).toHaveCount(5)
  const q = (await saved(page)).round!.list[0]
  const miss = (q.correct + 1) % 5
  await page.keyboard.press(String(miss + 1))
  await expect(page.locator('.wrong')).toContainText(q.options[miss])
  await expect(page.locator('.right')).toContainText(q.options[q.correct])
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(page.locator('.day')).toContainText('푼 문제 1')
  await button(page, '이어 풀기').click()
  await expect(page.locator('.feedback')).toContainText('오답 노트')
  await page.keyboard.press('Enter')
  await expect(page.locator('.qidx')).toHaveText('2 / 10')
  await page.getByRole('button', { name: /오답 노트/ }).click()
  await button(page, '오답 다시 풀기').click()
  await button(page, '취소').click()
  await button(page, '오답 다시 풀기').click()
  await button(page, '새로 시작').click()
  await expect(page.locator('.gamebar')).toContainText('오답 다시 풀기')
  await expect(page.locator('.question')).toContainText('브론즈 단어')
  const retry = (await saved(page)).round!.list[0]
  expect(retry.id).toBe(q.id)
  await page.locator('.answer').nth(retry.correct).click()
  await button(page, '결과 보기').click()
  await expect(page.locator('.report')).toContainText('정답률 100%')
  await page.reload()
  await button(page, '처음으로').click()
  await expect(page.locator('.day')).toContainText('정답률 50%')
  await button(page, '오답 노트').click()
  await expect(page.locator('.empty')).toContainText('아직 틀린 문제가 없어!')
})

test('search, filter, hide and expand entries on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/')
  await button(page, '단어장').click()
  await expect(page.locator('summary')).toHaveCount(40)
  await page.locator('.more').click()
  await expect(page.locator('summary')).toHaveCount(80)
  await button(page, '브론즈').click()
  await expect(page.locator('.listhead')).toContainText('64개 단어')
  await button(page, '뜻 가리기').click()
  await page.getByRole('searchbox').fill('claim')
  const entry = page.locator('summary').filter({ has: page.getByText('claim', { exact: true }) })
  await expect(entry).toContainText('뜻 확인')
  await entry.click()
  await expect(page.locator('details[open]')).toContainText('주장하다')
  await page.getByRole('searchbox').fill('없는단어abc')
  await button(page, '필터 초기화').click()
  await expect(page.locator('.listhead')).toContainText('1,000개 단어')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
})

test('migrates an old save and restores its JSON backup with explicit confirmation', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: /마스터/ }).click()
  await page.getByRole('switch').click()
  await button(page, '혼합').click()
  await button(page, '퀴즈 시작').click()
  await page.locator('.answer').first().click()
  const before = await saved(page)
  await page.evaluate((k) => {
    const value = JSON.parse(localStorage.getItem(k)!)
    delete value.sync
    localStorage.setItem(k, JSON.stringify(value))
  }, key)
  await page.reload()
  await expect(button(page, '이어 풀기')).toBeVisible()
  await page.locator('.manage').click()
  const download = page.waitForEvent('download')
  await button(page, 'JSON 백업').click()
  const file = await (await download).path()
  await button(page, '닫기').click()
  await page.evaluate((k) => localStorage.removeItem(k), key)
  await page.reload()
  await page.locator('.manage').click()
  const input = page.locator('input[type=file]')
  await input.setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{}'),
  })
  await expect(page.getByRole('alert')).toContainText('읽을 수 없어요')
  await input.setInputFiles(file)
  await button(page, '기록 교체').click()
  await button(page, '이어 풀기').click()
  expect((await saved(page)).round).toEqual(before.round)
  await expect(page.locator('.feedback')).toBeVisible()
})
