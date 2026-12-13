import { expect, test } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'

// Ficha que usa um livro que não está registrado (sem cópia no aparelho, sem rede, sem login).
const orfa = { ...guerreiro(3), id: 'orfa', nome: 'Ficha do Livro Ausente', antecedenteId: 'criminoso-24' }
const comum = { ...guerreiro(1), id: 'comum', nome: 'Ficha Comum' }

test.describe('ficha de livro que não carregou', () => {
  test('a página inicial não quebra quando a ficha escolhida usa antecedente de livro ausente', async ({ page }) => {
    await guardarFichas(page, [orfa, comum])
    await page.goto('#/')
    await expect(page.getByText('Algo deu errado')).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Fichas' })).toBeVisible()
    await expect(page.getByRole('article')).toContainText('ainda não terminou de baixar')
  })

  test('a ficha aberta direto mostra o aviso em vez de erro', async ({ page }) => {
    await guardarFichas(page, [orfa])
    await page.goto('#/p/orfa')
    await expect(page.getByRole('heading', { name: 'Livro ainda não carregado' })).toBeVisible()
  })
})
