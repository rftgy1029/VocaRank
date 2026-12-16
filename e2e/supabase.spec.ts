import { expect, test, type Page } from '@playwright/test'
import type { AnswerLog, Progress } from '../src/domain/model'

test.use({ baseURL: 'http://127.0.0.1:4174' })

const email = 'learner@example.invalid'
const id = crypto.randomUUID()
const user = {
  id,
  email,
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: {},
  user_metadata: {},
}

async function login(page: Page) {
  await page.goto('/')
  await page.locator('.manage').click()
  await page.getByLabel('이메일').fill(email)
  await page.getByLabel('비밀번호').fill('test-only')
  await page.getByRole('button', { name: '로그인', exact: true }).click()
  await expect(page.locator('.manage')).toContainText('동기화 완료')
}

test('sends the pending answers through supabase-js and loads the same quiz on a second device', async ({
  page,
  browser,
}) => {
  let passwordChanged = false
  let row: { revision: string; progress: Progress } | null = null
  const logs: AnswerLog[] = []
  const unexpected: string[] = []

  async function mockServer(device: Page) {
    await device.route('https://vocarank.supabase.invalid/**', async (route) => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      if (path === '/auth/v1/token') {
        await route.fulfill({
          json: {
            access_token: 'fixture-token',
            refresh_token: 'test-refresh',
            expires_in: 3600,
            token_type: 'bearer',
            user,
          },
        })
        return
      }
      if (path === '/auth/v1/logout') {
        await route.fulfill({ status: 204 })
        return
      }
      if (path === '/auth/v1/user') {
        if (request.method() === 'PUT') {
          const fields = request.postDataJSON()
          passwordChanged =
            fields.current_password === 'test-only' && fields.password === 'new-fixture-value'
        }
        await route.fulfill({ json: user })
        return
      }
      if (request.headers().authorization !== 'Bearer fixture-token')
        unexpected.push('missing auth')
      if (path === '/rest/v1/user_progress') {
        await route.fulfill({ json: row ? [row] : [] })
        return
      }
      if (path === '/rest/v1/rpc/save_study') {
        const args = request.postDataJSON()
        if (args.p_user_id !== id || args.p_base !== (row?.revision ?? null))
          unexpected.push('invalid write')
        logs.push(...args.p_answers)
        row = { revision: args.p_revision, progress: args.p_progress }
        await route.fulfill({ json: true })
        return
      }
      unexpected.push(path)
      await route.fulfill({ status: 404 })
    })
  }

  await mockServer(page)
  await login(page)
  await page.locator('.start').click()
  const selected = await page.locator('.answer span').first().innerText()
  await page.locator('.answer').first().click()
  await page.locator('.pause').click()
  await expect.poll(() => logs.length).toBe(1)
  expect(logs[0].picked).toBe(selected)
  await expect(page.locator('.manage')).toContainText('동기화 완료')

  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    baseURL: 'http://127.0.0.1:4174',
  })
  await mockServer(phone)
  await login(phone)
  await phone.getByRole('button', { name: '이어 풀기' }).click()
  await expect(phone.locator('.feedback')).toBeVisible()
  await expect(phone.locator('.answer span').first()).toHaveText(selected)
  await phone.close()

  await page.locator('.manage').click()
  await page.getByRole('button', { name: '비밀번호 변경', exact: true }).click()
  await page.getByLabel('현재 비밀번호').fill('test-only')
  await page.getByLabel('새 비밀번호 (8자 이상)').fill('new-fixture-value')
  await page.getByLabel('새 비밀번호 확인').fill('wrong-fixture-value')
  await page.getByRole('button', { name: '새 비밀번호 저장' }).click()
  await expect(page.getByRole('alert')).toContainText('일치하지 않아요')
  expect(passwordChanged).toBe(false)
  await page.getByLabel('새 비밀번호 확인').fill('new-fixture-value')
  await page.getByRole('button', { name: '새 비밀번호 저장' }).click()
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('변경했어요')
  expect(passwordChanged).toBe(true)
  await page.getByRole('button', { name: '로그아웃' }).click()
  await expect(page.locator('.manage')).toContainText('로그인 및 기록 관리')
  await expect(page.getByRole('button', { name: '이어 풀기' })).toHaveCount(0)
  expect(unexpected).toEqual([])
})
