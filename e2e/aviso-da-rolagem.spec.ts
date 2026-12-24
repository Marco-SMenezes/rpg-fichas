import { expect, test } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

test('o aviso da última rolagem some ao abrir outra ficha', async ({ page }) => {
  const a = { ...guerreiro(3), id: 'ficha-a', nome: 'Ficha A' }
  const b = { ...guerreiro(3), id: 'ficha-b', nome: 'Ficha B' }
  await ligarNuvem(page, {})
  await guardarFichas(page, [a, b])
  await page.goto('#/p/ficha-a')
  await page.getByRole('button', { name: /^Força 16.*Rolar teste/ }).click()
  await expect(page.locator('.resultado')).toBeVisible()
  await page.evaluate(() => {
    location.hash = '#/p/ficha-b'
  })
  await expect(page.getByRole('heading', { name: 'Ficha B' }).first()).toBeVisible()
  await expect(page.locator('.resultado')).toBeHidden()
})
