import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  const page = await browser.newPage()
  const origin = process.env.TEST_URL || 'http://localhost:3111'
  let attempts = 0
  await page.route('**/api/account', (route) => route.fulfill({ json: { name: null, ai: true } }))
  await page.route('**/api/plan', (route) => {
    if (route.request().postDataJSON().basic) return route.continue()
    attempts++
    return route.fulfill({ status: 503, json: { error: '추천 연결 오류' } })
  })
  const modal = page.getByRole('dialog')
  const click = (name, root = modal) => root.getByRole('button', { name, exact: true }).click()
  await page.goto(origin)
  await page.waitForFunction(() => !!document.querySelector('header .login:not(:disabled)'))
  await click('로드맵 만들기', page)
  await click('다음')
  await click('REST API 설계하기')
  await click('로드맵 만들기')
  await click('다시 시도')
  await page.getByText('기본 추천', { exact: true }).waitFor()
  assert.equal(attempts, 2)
  const first = await page.locator('main').innerText()
  await click('정보·목표 수정', page)
  await click('프론트엔드 개발자')
  await click('다음')
  await click('반응형 화면 구현하기')
  await click('다시 추천받기')
  await modal.getByText(/기존 계획은 유지/).waitFor()
  await click('닫기')
  assert.equal(await page.locator('main').innerText(), first)
  assert.equal(attempts, 3)
  console.log('initial retry, basic fallback and failed replan passed')
} finally {
  await browser.close()
}
