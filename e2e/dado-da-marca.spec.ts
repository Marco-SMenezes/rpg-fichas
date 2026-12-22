import { expect, test } from '@playwright/test'

const animacoesDoDado = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.querySelector('.topo__marca svg')!.getAnimations().length)

test('clicar em Tomo gira o dado, na lista e vindo de outra aba', async ({ browser }) => {
  const contexto = await browser.newContext({ reducedMotion: 'no-preference', baseURL: 'http://localhost:4173/rpg-fichas/' })
  const page = await contexto.newPage()
  await page.goto('#/dados')
  expect(await animacoesDoDado(page)).toBe(0)
  await page.locator('.topo__marca').click()
  await expect(page).toHaveURL(/#\/$/)
  await expect.poll(() => animacoesDoDado(page)).toBeGreaterThan(0)
  await page.locator('.topo__marca').click()
  await expect.poll(() => animacoesDoDado(page)).toBeGreaterThan(0)
  await contexto.close()
})
