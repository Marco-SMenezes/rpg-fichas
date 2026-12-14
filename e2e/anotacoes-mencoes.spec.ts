import { expect, test } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { EU, ligarNuvem } from './nuvem-simulada'

test('@personagem e [[anotação]] viram links, com sugestões ao digitar', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  const ficha = { ...guerreiro(1), nome: 'Brogar' }
  await guardarFichas(page, [ficha])
  const base = { pasta_id: null, autor: EU, compartilhada: false, campanha_id: null, atualizado_em: '2026-12-01T00:00:00Z' }
  nuvem.tabela('anotacoes').push({ ...base, id: 'n1', titulo: 'Taverna', texto: 'Cerveja boa.' })
  nuvem.tabela('anotacoes').push({ ...base, id: 'n2', titulo: 'Diário', texto: '' })
  await page.goto('#/anotacoes/n2')
  const campo = page.getByLabel('Texto', { exact: true })
  await campo.pressSequentially('Hoje @bro')
  await page.getByRole('button', { name: 'Brogar' }).click()
  await campo.pressSequentially('bebeu em [[tav')
  await page.getByRole('button', { name: 'Taverna' }).click()
  await expect(campo).toHaveValue('Hoje @Brogar bebeu em [[Taverna]]')
  await page.getByRole('button', { name: 'Pronto' }).click()

  await expect(page.getByRole('link', { name: '@Brogar' })).toHaveAttribute('href', `#/p/${ficha.id}`)
  await page.getByRole('link', { name: 'Taverna' }).click()
  await expect(page).toHaveURL(/#\/anotacoes\/n1$/)
  await expect(page.getByText('Cerveja boa.')).toBeVisible()
})
