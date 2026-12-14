import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('o diário de sessão cria a anotação com o modelo e conta as sessões', async ({ page }) => {
  const nuvem = await ligarNuvem(page, {
    campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: EU }],
    membros: [{ campanha_id: 'c1', usuario: EU, personagem_id: 'p1' }],
  })
  nuvem
    .tabela('anotacoes')
    .push({ id: 'n1', campanha_id: 'c1', pasta_id: null, autor: EU, titulo: 'Sessão 4 - 01/12/2026', texto: 'antiga', compartilhada: false })
  await page.goto('#/c/c1/anotacoes')
  await expect(page.getByRole('button', { name: /Sessão 4/ })).toBeVisible()
  await page.getByRole('button', { name: 'Diário de sessão' }).click()
  await expect(page.getByRole('textbox', { name: 'Título' })).toHaveValue(/^Sessão 5 - \d\d\/\d\d\/\d{4}$/)
  const campo = page.getByRole('textbox', { name: 'Texto da anotação' })
  await expect(campo).toContainText('Sessão: 5')
  await expect(campo.getByRole('heading', { name: 'Resumo' })).toBeVisible()
  await expect.poll(() => nuvem.tabela('anotacoes').at(-1)?.texto).toContain('## Pendências')
})
