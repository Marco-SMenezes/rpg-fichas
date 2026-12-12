import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem } from './nuvem-simulada'

// Classe inventada, só para testar a escolha de edição; nada do livro de verdade.
const LIVRO = {
  versao: 1,
  dados: {
    classes: [
      {
        id: 'classe-teste-24',
        nome: 'Classe de Teste 2024',
        pagina: null,
        dadoDeVida: 10,
        resistencias: ['for', 'con'],
        armaduras: ['leve'],
        armas: { categorias: ['simples'], especificas: [] },
        ferramentas: [],
        pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao', 'historia'] },
        equipamentoFixo: [],
        equipamentoEscolhas: [],
        habilidades: [{ nivel: 1, id: 'h1', nome: 'Habilidade de Teste', pagina: null, resumo: 'Faz algo.' }],
        niveisIncremento: [4, 8],
        nivelSubclasse: 3,
        nomeSubclasse: 'Subclasse',
      },
    ],
  },
}

const proximo = (page: Page) => page.getByRole('button', { name: 'Próximo' }).click()

async function abrir(page: Page, ligado: boolean) {
  await page.addInitScript(
    ([livro, meus]) => {
      localStorage.setItem('tomo:livro:phb24', JSON.stringify(livro))
      localStorage.setItem('tomo:meus-livros', meus as string)
    },
    [LIVRO, ligado ? '{"livro-phb24":true}' : '{}'] as const,
  )
  await ligarNuvem(page, {})
  await page.goto('#/novo')
  await page.getByLabel('Nome do personagem').fill('Bruna')
}

test.describe('criação: regras de 2014 ou 2024', () => {
  test('sem o livro de 2024 ligado, não há escolha de regras', async ({ page }) => {
    await abrir(page, false)
    await expect(page.getByRole('group', { name: 'Regras desta ficha' })).toHaveCount(0)
  })

  test('com o livro ligado, as regras de 2024 trocam a lista de classes', async ({ page }) => {
    await abrir(page, true)
    const grupo = page.getByRole('group', { name: 'Regras desta ficha' })
    await expect(grupo.getByRole('button', { name: 'Regras de 2014' })).toHaveAttribute('aria-pressed', 'true')
    await grupo.getByRole('button', { name: 'Regras de 2024' }).click()
    await expect(grupo.getByRole('button', { name: 'Regras de 2024' })).toHaveAttribute('aria-pressed', 'true')
    await proximo(page)
    await proximo(page)
    await expect(page.locator('h1')).toHaveText('Classe')
    await expect(page.getByRole('radio', { name: /^Classe de Teste 2024/ })).toBeChecked()
    await expect(page.getByRole('radio', { name: /^Guerreiro/ })).toHaveCount(0)
  })

  test('nas regras de 2014 a classe de 2024 não aparece', async ({ page }) => {
    await abrir(page, true)
    await proximo(page)
    await proximo(page)
    await expect(page.locator('h1')).toHaveText('Classe')
    await expect(page.getByRole('radio', { name: /^Guerreiro/ })).toBeVisible()
    await expect(page.getByRole('radio', { name: /^Classe de Teste 2024/ })).toHaveCount(0)
  })
})
