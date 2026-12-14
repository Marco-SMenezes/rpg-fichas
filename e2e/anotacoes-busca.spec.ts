import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('a busca acha anotações pessoais e de campanha, e abre a achada', async ({ page }, info) => {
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
  // A achada de uma campanha abre no painel da própria página principal, com o grupo da campanha aberto na lista.
  await expect(page).toHaveURL(/#\/anotacoes\/n2$/)
  // (No celular a lista fica escondida enquanto a anotação está aberta.)
  if (info.project.name === 'computador') {
    await expect(page.getByRole('navigation', { name: 'Pastas e anotações' }).getByRole('button', { name: /^A Mina Perdida/ })).toHaveAttribute('aria-expanded', 'true')
  }
  await expect(page.getByRole('textbox', { name: 'Título' })).toHaveValue('Entrada')
  await expect(page.getByRole('textbox', { name: 'Texto da anotação' }).locator('strong')).toHaveText('Cuidado')
})
