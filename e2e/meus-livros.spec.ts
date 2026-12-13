import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem } from './nuvem-simulada'

const botaoDoTopo = (page: Page) => page.getByRole('button', { name: /^Livros,/ })

test.describe('meus livros', () => {
  test.beforeEach(async ({ page }) => {
    await ligarNuvem(page, {})
    await page.goto('#/')
  })

  test('liga e desliga um livro e lembra a escolha ao recarregar', async ({ page }) => {
    await botaoDoTopo(page).click()
    const caixa = page.getByRole('checkbox', { name: /Xanathar/ })
    await expect(caixa).not.toBeChecked()
    await caixa.check()
    expect(await page.evaluate(() => localStorage.getItem('tomo:meus-livros'))).toBe('{"livro-xge":true}')
    await page.reload()
    await botaoDoTopo(page).click()
    await expect(page.getByRole('checkbox', { name: /Xanathar/ })).toBeChecked()
    await page.getByRole('checkbox', { name: /Xanathar/ }).uncheck()
    expect(await page.evaluate(() => localStorage.getItem('tomo:meus-livros'))).toBe('{}')
  })

  test('o botão do topo tem nome e mostra quantos livros extras estão ligados', async ({ page }) => {
    await expect(botaoDoTopo(page)).toHaveAccessibleName('Livros, só o Livro do Jogador')
    await expect(botaoDoTopo(page)).toBeVisible()
    await botaoDoTopo(page).click()
    await page.getByRole('checkbox', { name: /Xanathar/ }).check()
    await page.keyboard.press('Escape')
    await expect(botaoDoTopo(page)).toHaveAccessibleName('Livros, 1 além do Livro do Jogador')
    await expect(botaoDoTopo(page)).toContainText('+1')
  })
})

test.describe('livros na criação de personagem', () => {
  test.beforeEach(async ({ page }) => {
    await ligarNuvem(page, { logado: false })
    await page.goto('#/novo')
  })

  test('o primeiro passo mostra a escolha dos livros aberta, antes de raça e classe', async ({ page }) => {
    const escolha = page.getByRole('region', { name: 'Quais livros esta ficha vai usar?' })
    await expect(escolha).toBeVisible()
    await escolha.getByRole('checkbox', { name: /Xanathar/ }).check()
    expect(await page.evaluate(() => localStorage.getItem('tomo:meus-livros'))).toBe('{"livro-xge":true}')
  })

  test('nos passos seguintes fica a faixa com os livros em uso e o botão de mudar', async ({ page }) => {
    await page.getByLabel('Nome do personagem').fill('Bruna')
    await page.getByRole('button', { name: 'Próximo' }).click()
    await expect(page.locator('h1')).toHaveText('Raça')
    await expect(page.getByRole('region', { name: 'Quais livros esta ficha vai usar?' })).toHaveCount(0)

    const faixa = page.getByRole('region', { name: 'Livros desta ficha' })
    await expect(faixa).toContainText('Livro do Jogador (2014)')
    await expect(faixa).not.toContainText('Xanathar')

    await faixa.getByRole('button', { name: 'Mudar livros' }).click()
    await page.getByRole('dialog', { name: 'Meus livros' }).getByRole('checkbox', { name: /Xanathar/ }).check()
    await page.keyboard.press('Escape')
    await expect(faixa).toContainText('Guia de Xanathar para Todas as Coisas')
  })
})
