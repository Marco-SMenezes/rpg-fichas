import { expect, test } from '@playwright/test'
import { guerreiro, guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

test('Atualizar a página mantém a aba da ficha', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  const f = guerreiro(1)
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  const abas = page.locator('.abas-ficha__aba')
  await expect(abas.nth(1)).toBeVisible()
  await abas.nth(1).click()
  const nome = await abas.nth(1).innerText()
  await page.reload()
  await expect(page.locator('.abas-ficha__aba[aria-current="page"]')).toHaveText(nome)
})

test('Atualizar a página mantém a seção do Guia', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await page.goto('#/guia')
  await page.getByRole('button', { name: 'Condições' }).click()
  await expect(page).toHaveURL(/#\/guia\/condicoes$/)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Condições' })).toHaveAttribute('aria-pressed', 'true')
})
