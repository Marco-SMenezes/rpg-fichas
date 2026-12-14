import { expect, test } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { EU, ligarNuvem } from './nuvem-simulada'

test('@personagem e [[anotação]] viram links, com sugestões ao digitar', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  const ficha = { ...guerreiro(1), nome: 'Brogar' }
  await guardarFichas(page, [ficha])
  const base = { pasta_id: null, autor: EU, compartilhada: false, campanha_id: null, etiqueta: null, atualizado_em: '2026-12-01T00:00:00Z' }
  nuvem.tabela('anotacoes').push({ ...base, id: 'n1', titulo: 'Taverna', texto: 'Cerveja boa.' })
  nuvem.tabela('anotacoes').push({ ...base, id: 'n2', titulo: 'Diário', texto: '' })
  await page.goto('#/anotacoes/n2')
  const campo = page.getByRole('textbox', { name: 'Texto da anotação' })
  await campo.click()
  await page.keyboard.type('Hoje @bro')
  await page.getByRole('group', { name: 'Sugestões de menção' }).getByRole('button', { name: 'Brogar' }).click()
  await page.keyboard.type('bebeu em [[tav')
  await page.getByRole('group', { name: 'Sugestões de menção' }).getByRole('button', { name: 'Taverna' }).click()
  await expect(campo).toHaveText('Hoje @Brogar bebeu em [[Taverna]]')
  await expect.poll(() => nuvem.tabela('anotacoes').find((n) => n.id === 'n2')?.texto).toBe('Hoje @Brogar bebeu em [[Taverna]]')

  await expect(campo.locator('.mencao', { hasText: '@Brogar' })).toHaveAttribute('data-href', `#/p/${ficha.id}`)
  await campo.locator('.mencao', { hasText: '[[Taverna]]' }).click()
  await expect(page).toHaveURL(/#\/anotacoes\/n1$/)
  await expect(page.getByRole('textbox', { name: 'Texto da anotação' })).toContainText('Cerveja boa.')
})
