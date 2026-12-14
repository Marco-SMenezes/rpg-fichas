import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('a busca acha anotações pessoais e de campanha, e abre a achada', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }] })
  const base = { pasta_id: null, autor: EU, compartilhada: false, atualizado_em: '2026-12-01T00:00:00Z' }
  nuvem.tabela('anotacoes').push({ ...base, id: 'n1', campanha_id: null, titulo: 'Vilão', texto: 'Um mago sombrio na Torre.' })
  nuvem
    .tabela('anotacoes')
    .push({ ...base, id: 'n2', campanha_id: 'c1', titulo: 'Entrada', texto: 'A torre fica ao norte. **Cuidado** com o vigia.' })
  nuvem.tabela('anotacoes').push({ ...base, id: 'n3', campanha_id: 'c1', titulo: 'Taverna', texto: 'Cerveja barata.' })
  await page.goto('#/anotacoes')
  await page.getByLabel('Palavra ou trecho').fill('TORRE')
  await expect(page.getByText('2 anotações.')).toBeVisible()
  await expect(page.getByRole('link', { name: /Vilão/ })).toContainText('Pessoal')
  await expect(page.getByRole('link', { name: /Entrada/ })).toContainText('A Mina Perdida')
  await expect(page.getByRole('link', { name: /Taverna/ })).toHaveCount(0)

  await page.getByRole('link', { name: /Entrada/ }).click()
  await expect(page).toHaveURL(/#\/c\/c1\/anotacoes\/n2$/)
  await expect(page.getByRole('textbox', { name: 'Título' })).toHaveValue('Entrada')
  await expect(page.getByRole('textbox', { name: 'Texto da anotação' }).locator('strong')).toHaveText('Cuidado')
})
