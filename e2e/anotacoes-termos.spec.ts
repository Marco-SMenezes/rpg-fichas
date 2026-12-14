import { expect, test } from '@playwright/test'
import { EU, ligarNuvem } from './nuvem-simulada'

test('magias, condições e monstros do texto abrem o resumo do livro', async ({ page }) => {
  const nuvem = await ligarNuvem(page, { campanhas: [] })
  nuvem
    .tabela('anotacoes')
    .push({ id: 'n1', campanha_id: null, pasta_id: null, autor: EU, titulo: 'Emboscada', texto: 'O mago lançou Bola de Fogo e o Goblin ficou cego.', compartilhada: false })
  await page.goto('#/anotacoes/n1')
  await page.getByRole('button', { name: 'Bola de Fogo' }).click()
  const janela = page.getByRole('dialog', { name: 'Bola de Fogo' })
  await expect(janela.getByText('Tempo de conjuração')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'cego' }).click()
  await expect(page.getByRole('dialog', { name: 'Cego' }).getByText(/Não vê/)).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Goblin' }).click()
  await expect(page.getByRole('dialog', { name: 'Goblin' }).getByText(/Classe de Armadura/i)).toBeVisible()
})
