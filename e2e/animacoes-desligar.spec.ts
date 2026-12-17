import { expect, test } from '@playwright/test'

test('Aparência > Animações desliga as animações, e a escolha fica guardada', async ({ page }) => {
  await page.goto('#/')
  const raiz = page.locator('html')
  await expect(raiz).toHaveAttribute('data-animacoes', 'ligadas')
  await page.getByRole('button', { name: 'Aparência' }).click()
  const grupo = page.getByRole('group', { name: 'Animações' })
  await expect(grupo.getByRole('button', { name: 'Ligadas', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await grupo.getByRole('button', { name: 'Desligadas' }).click()
  await expect(raiz).toHaveAttribute('data-animacoes', 'desligadas')
  // Com tudo desligado, nem a janela aberta tem animação.
  const animacao = await page.getByRole('dialog').evaluate((d) => getComputedStyle(d).animationName)
  expect(animacao).toBe('none')
  await page.reload()
  await expect(raiz).toHaveAttribute('data-animacoes', 'desligadas')
})

test('com as animações ligadas e movimento permitido, a janela anima ao abrir', async ({ browser }) => {
  const contexto = await browser.newContext({ reducedMotion: 'no-preference', baseURL: 'http://localhost:4173/rpg-fichas/' })
  const page = await contexto.newPage()
  await page.goto('#/')
  await page.getByRole('button', { name: 'Aparência' }).click()
  const animacao = await page.getByRole('dialog').evaluate((d) => getComputedStyle(d).animationName)
  expect(animacao).not.toBe('none')
  await contexto.close()
})
