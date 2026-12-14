import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('etiqueta uma anotação e filtra a lista por ela, também na busca', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  const base = { campanha_id: null, pasta_id: null, autor: EU, compartilhada: false, etiqueta: null, atualizado_em: '2026-12-01T00:00:00Z' }
  nuvem.tabela('anotacoes').push({ ...base, id: 'n1', titulo: 'Taverneiro', texto: 'Dono da taverna.', etiqueta: 'npc' })
  nuvem.tabela('anotacoes').push({ ...base, id: 'n2', titulo: 'Porto', texto: 'Cidade da taverna grande.' })
  await page.goto('#/anotacoes')
  await expect(page.getByRole('button', { name: /Taverneiro/ })).toContainText('NPC')

  // Etiquetar o Porto pelo editor.
  await page.getByRole('button', { name: /Porto/ }).click()
  await page.getByLabel('Etiqueta').selectOption('local')
  await expect.poll(() => nuvem.tabela('anotacoes').find((n) => n.id === 'n2')?.etiqueta).toBe('local')
  await page.getByRole('button', { name: 'Voltar' }).click()

  // Filtrar a lista.
  const lista = page.getByRole('list', { name: 'Pastas e anotações' })
  await page.getByRole('group', { name: 'Mostrar só' }).last().getByRole('button', { name: 'Local' }).click()
  await expect(lista.getByRole('button', { name: /Porto/ })).toBeVisible()
  await expect(lista.getByRole('button', { name: /Taverneiro/ })).toHaveCount(0)

  // Na busca, o filtro vale também.
  await page.getByLabel('Palavra ou trecho').fill('taverna')
  await expect(page.getByRole('link', { name: /Taverneiro/ })).toBeVisible()
  await page.getByRole('group', { name: 'Mostrar só' }).first().getByRole('button', { name: 'Local' }).click()
  await expect(page.getByRole('link', { name: /Porto/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Taverneiro/ })).toHaveCount(0)
})
