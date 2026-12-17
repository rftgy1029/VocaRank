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
  await page.getByRole('button', { name: '이메일로 로그인' }).click()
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
      if (path === '/auth/v1/passkeys/authentication/options') {
        await route.fulfill({
          status: 404,
          json: { error_code: 'passkey_disabled', msg: 'Passkeys disabled' },
        })
        return
      }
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
  await expect(page.getByRole('button', { name: '패스키로 로그인' })).toBeVisible()
  await expect(page.locator('header, dialog, input')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '이어 풀기' })).toHaveCount(0)
  expect(unexpected).toEqual([])
})

test('registers a discoverable passkey, signs back in, and confirms revocation', async ({
  page,
}) => {
  // The real browser and SDK perform WebAuthn. Only the Supabase HTTP API is simulated.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  const session = {
    user,
    access_token: 'passkey-fixture',
    refresh_token: 'test-refresh',
    expires_in: 3600,
    token_type: 'bearer',
  }
  const metadata = {
    id: crypto.randomUUID(),
    friendly_name: '가상 인증기',
    created_at: new Date().toISOString(),
  }
  const challenge = () =>
    Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
  const registration = {
    challenge_id: crypto.randomUUID(),
    options: {
      challenge: challenge(),
      rp: { name: 'VocaRank', id: 'localhost' },
      user: { id: Buffer.from(id).toString('base64url'), name: email, displayName: 'Learner' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
    },
  }
  const authentication = {
    challenge_id: crypto.randomUUID(),
    options: { challenge: challenge(), rpId: 'localhost', userVerification: 'preferred' },
  }
  let credentialId = ''
  let signedIn = false
  let challenges = 0
  let removed = false
  const unexpected: string[] = []
  await page.route('https://vocarank.supabase.invalid/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    const api = '/auth/v1/passkeys'
    if (path === '/auth/v1/token') return route.fulfill({ json: session })
    if (path === '/auth/v1/logout') return route.fulfill({ status: 204 })
    if (path === api + '/authentication/options') {
      challenges++
      return route.fulfill({ json: authentication })
    }
    if (path === api + '/authentication/verify') {
      const body = req.postDataJSON()
      expect(body.challenge_id).toBe(authentication.challenge_id)
      expect(body.credential.id).toBe(credentialId)
      expect(body.credential.response.signature).toBeTruthy()
      const client = JSON.parse(
        Buffer.from(body.credential.response.clientDataJSON, 'base64url').toString(),
      )
      expect(client).toMatchObject({
        challenge: authentication.options.challenge,
        type: 'webauthn.get',
        origin: 'http://localhost:4174',
      })
      signedIn = true
      return route.fulfill({ json: session })
    }
    expect(req.headers().authorization).toBe('Bearer passkey-fixture')
    if (path === '/rest/v1/user_progress') return route.fulfill({ json: [] })
    if (path === api) return route.fulfill({ json: credentialId && !removed ? [metadata] : [] })
    if (path === api + '/registration/options') return route.fulfill({ json: registration })
    if (path === api + '/registration/verify') {
      const body = req.postDataJSON()
      expect(body.challenge_id).toBe(registration.challenge_id)
      expect(body.credential.response.attestationObject).toBeTruthy()
      credentialId = body.credential.id
      return route.fulfill({ json: metadata })
    }
    if (path === api + '/' + metadata.id) {
      if (req.method() === 'PATCH') {
        metadata.friendly_name = req.postDataJSON().friendly_name
        return route.fulfill({ json: metadata })
      }
      if (req.method() === 'DELETE') {
        removed = true
        return route.fulfill({ status: 204 })
      }
    }
    unexpected.push(path)
    return route.fulfill({ status: 404 })
  })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const settings = page.locator('.manage')
  await page.setViewportSize({ width: 360, height: 760 })
  await page.goto('http://localhost:4174/')
  await click('이메일로 로그인')
  await expect(page.locator('header, dialog')).toHaveCount(0)
  await expect(page.getByLabel('이메일')).toHaveAttribute('autocomplete', 'username webauthn')
  await page.getByLabel('이메일').fill(email)
  await page.getByLabel('비밀번호').fill('test-only')
  await click('로그인')
  await expect(settings).toContainText('동기화 완료')
  await settings.click()
  await click('패스키 관리')
  await click('패스키 등록')
  await expect(page.locator('.passkeys')).toContainText('가상 인증기')
  expect(credentialId).toBeTruthy()
  await click('이름 변경')
  await page.getByLabel('패스키 이름').fill('내 휴대폰')
  await click('저장')
  await expect(page.locator('.passkeys strong')).toHaveText('내 휴대폰')
  await click('기록 관리로 돌아가기')
  const beforeLogout = challenges
  await click('로그아웃')
  await expect(page.getByRole('button', { name: '패스키로 로그인' })).toBeVisible()
  await expect(page.locator('header, dialog, input')).toHaveCount(0)
  expect(challenges).toBe(beforeLogout)
  // No clicks on either reload. Only the first one should need a passkey.
  await page.reload()
  await expect(settings).toContainText('동기화 완료')
  expect(signedIn).toBe(true)
  expect(challenges).toBe(beforeLogout + 1)
  await page.reload()
  await expect(settings).toContainText('동기화 완료')
  expect(challenges).toBe(beforeLogout + 1)
  await settings.click()
  await expect(page.getByRole('dialog')).toContainText(email)
  await click('패스키 관리')
  await click('해제')
  await click('취소')
  expect(removed).toBe(false)
  await click('해제')
  await click('해제 확인')
  await expect(page.locator('.passkeys li')).toHaveCount(0)
  expect(removed).toBe(true)
  expect(unexpected).toEqual([])
})

test('keeps email login available if WebAuthn is unsupported', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'PublicKeyCredential', { value: undefined }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: '이메일로 로그인' }).click()
  await expect(page.getByRole('button', { name: '패스키로 로그인' })).toHaveCount(0)
  await expect(page.getByLabel('비밀번호')).toBeEditable()
  await expect(page.getByRole('button', { name: '로그인', exact: true })).toBeEnabled()
})

test('shows a helpful message and keeps the form usable on an expired challenge', async ({
  page,
}) => {
  await page.route(
    'https://vocarank.supabase.invalid/auth/v1/passkeys/authentication/options',
    (route) =>
      route.fulfill({
        status: 400,
        json: { error_code: 'webauthn_challenge_expired', msg: 'Challenge expired' },
      }),
  )
  await page.goto('/')
  const passkey = page.getByRole('button', { name: '패스키로 로그인' })
  await expect(page.getByRole('alert')).toContainText('인증 시간이 지났어요')
  await expect(passkey).toBeEnabled()
  await page.getByRole('button', { name: '이메일로 로그인' }).click()
  await expect(page.getByLabel('이메일')).toBeEditable()
})

test('shows only the native passkey prompt at startup and retries only on request', async ({
  page,
}) => {
  let challenges = 0
  await page.route(
    'https://vocarank.supabase.invalid/auth/v1/passkeys/authentication/options',
    (route) => {
      challenges++
      return route.fulfill({
        json: {
          challenge_id: crypto.randomUUID(),
          options: { challenge: 'RXhhbXBsZUNoYWxsZW5nZQ', rpId: 'localhost' },
        },
      })
    },
  )
  await page.addInitScript(() => {
    Object.defineProperty(navigator.credentials, 'get', {
      value: (options: CredentialRequestOptions) => {
        if (!options.publicKey || options.mediation === 'conditional')
          throw new Error('Expected a native prompt')
        return new Promise((_resolve, reject) => {
          document.addEventListener(
            'cancel-test-prompt',
            () => reject(new DOMException('Canceled', 'NotAllowedError')),
            { once: true },
          )
          document.documentElement.dataset.prompt = 'open'
        })
      },
    })
  })
  await page.goto('http://localhost:4174/')
  const retry = page.getByRole('button', { name: '패스키로 로그인' })
  for (const attempt of [1, 2]) {
    if (attempt === 2) await retry.click()
    await expect(page.locator('html')).toHaveAttribute('data-prompt', 'open')
    await expect(page.locator('body')).toHaveText('')
    await expect(page.locator('button, input, header, dialog')).toHaveCount(0)
    await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
    await page.evaluate(() => {
      delete document.documentElement.dataset.prompt
      document.dispatchEvent(new Event('cancel-test-prompt'))
    })
    await expect(retry).toBeEnabled()
    await expect(page.locator('input, header, dialog')).toHaveCount(0)
    expect(challenges).toBe(attempt)
  }
})
