import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('personalizar as anotações: ícone sem texto, fundo e letra ficam guardados', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  nuvem.tabela('anotacoes').push({ id: 'n1', campanha_id: null, pasta_id: null, autor: EU, titulo: 'Porto', texto: 'Texto', compartilhada: false, etiqueta: null, ordem: 0, atualizado_em: '2026-12-01T00:00:00Z' })
  await page.goto('#/anotacoes/n1')
  const botao = page.getByRole('button', { name: 'Personalizar anotações' })
  await expect(botao).toBeVisible()
  await expect(botao).toHaveText('')
  await botao.click()
  const dialogo = page.getByRole('dialog', { name: 'Personalizar anotações' })
  await dialogo.getByRole('button', { name: 'Pautado' }).click()
  await dialogo.getByRole('button', { name: 'Grande' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-anot-fundo', 'pautado')
  await expect(page.locator('html')).toHaveAttribute('data-anot-letra', 'grande')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-anot-fundo', 'pautado')
})
