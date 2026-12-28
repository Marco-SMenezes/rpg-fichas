import { expect, test } from '@playwright/test'
import { guerreiro, guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

test('Modo de jogo: a história e o que define o item ficam só para ver', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  const f = guerreiro(1)
  f.historia.objetivo = 'Achar a guilda'
  f.historia.idade = '30 anos'
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  const aba = (nome: string) => page.locator('.abas-ficha__aba', { hasText: nome }).first().click()

  await page.getByRole('button', { name: 'Modo de jogo' }).click()
  await aba('História')
  const bloco = (id: string) => page.locator(`[data-bloco="${id}"]`)
  await expect(bloco('objetivo').getByLabel('Objetivo')).toHaveValue('Achar a guilda')
  await expect(bloco('objetivo').getByLabel('Objetivo')).not.toBeEditable()
  await expect(bloco('objetivo').getByLabel('Passado')).not.toBeEditable()
  await expect(bloco('objetivo').getByLabel('Tendência')).toBeDisabled()
  await expect(bloco('personalidade').getByLabel('Ideais')).not.toBeEditable()
  await expect(bloco('aparencia').getByLabel('Idade')).not.toBeEditable()
  await expect(bloco('aparencia').getByLabel('Gênero')).toBeDisabled()
  // Anotações são da sessão: continuam abertas.
  await expect(bloco('anotacoes').getByRole('textbox')).toBeEditable()

  await aba('Inventário')
  const linha = page.locator('.item').first()
  await linha.getByText('Descrição e mais').click()
  await expect(linha.getByLabel('Item mágico')).toBeHidden()
  await expect(linha.getByLabel('Tem cargas')).toBeHidden()
  await expect(linha.getByLabel('Guarda outros itens')).toBeHidden()
  await expect(linha.getByRole('textbox')).toBeEditable()

  await page.getByRole('button', { name: 'Sair do modo de jogo' }).click()
  await expect(linha.getByLabel('Item mágico')).toBeVisible()
  await aba('História')
  await expect(bloco('objetivo').getByLabel('Objetivo')).toBeEditable()
  await expect(bloco('aparencia').getByLabel('Gênero')).toBeEnabled()
})
