import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('magias, condições e monstros do texto abrem o resumo do livro', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  nuvem.tabela('anotacoes').push({
    id: 'n1',
    campanha_id: null,
    pasta_id: null,
    autor: EU,
    titulo: 'Emboscada',
    texto: 'Lançou Bola de Fogo e o Goblin ficou cego.',
    compartilhada: false,
    etiqueta: null,
  })
  await page.goto('#/anotacoes/n1')
  const campo = page.getByRole('textbox', { name: 'Texto da anotação' })
  // As fontes mudam a largura do texto ao carregar; espera para o clique cair no termo certo.
  await page.evaluate(() => document.fonts.ready)
  await expect(campo.locator('.termo', { hasText: 'Goblin' })).toBeVisible()
  await campo.locator('.termo', { hasText: 'Bola de Fogo' }).click()
  const janela = page.getByRole('dialog', { name: 'Bola de Fogo' })
  await expect(janela.getByText('Tempo de conjuração')).toBeVisible()
  await page.keyboard.press('Escape')

  await campo.locator('.termo', { hasText: 'cego' }).click()
  await expect(page.getByRole('dialog', { name: 'Cego' }).getByText(/Não vê/)).toBeVisible()
  await page.keyboard.press('Escape')

  await campo.locator('.termo', { hasText: 'Goblin' }).click()
  await expect(page.getByRole('dialog', { name: 'Goblin' }).getByText(/Classe de Armadura/i)).toBeVisible()
})
