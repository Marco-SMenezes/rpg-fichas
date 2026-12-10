import { expect, test } from '@playwright/test'
import { ligarNuvem } from './nuvem-simulada'

test.describe('meus livros', () => {
  test.beforeEach(async ({ page }) => {
    await ligarNuvem(page, {})
    await page.goto('#/')
  })

  test('liga e desliga um livro e lembra a escolha ao recarregar', async ({ page }) => {
    await page.getByRole('button', { name: 'Meus livros' }).click()
    const caixa = page.getByRole('checkbox', { name: /Xanathar/ })
    await expect(caixa).not.toBeChecked()
    await caixa.check()
    expect(await page.evaluate(() => localStorage.getItem('tomo:meus-livros'))).toBe('{"livro-xge":true}')
    await page.reload()
    await page.getByRole('button', { name: 'Meus livros' }).click()
    await expect(page.getByRole('checkbox', { name: /Xanathar/ })).toBeChecked()
    await page.getByRole('checkbox', { name: /Xanathar/ }).uncheck()
    expect(await page.evaluate(() => localStorage.getItem('tomo:meus-livros'))).toBe('{}')
  })
})
