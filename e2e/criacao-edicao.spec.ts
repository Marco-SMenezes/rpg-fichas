import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem } from './nuvem-simulada'

// Classe inventada, só para testar a escolha de edição; nada do livro de verdade.
const LIVRO = {
  versao: 1,
  dados: {
    classes: [
      {
        id: 'guerreiro-24',
        nome: 'Guerreiro',
        pagina: null,
        dadoDeVida: 10,
        resistencias: ['for', 'con'],
        armaduras: ['leve'],
        armas: { categorias: ['simples'], especificas: [] },
        ferramentas: [],
        pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao', 'historia'] },
        equipamentoFixo: [],
        equipamentoEscolhas: [],
        habilidades: [{ nivel: 1, id: 'h1', nome: 'Surto de Teste', pagina: null, resumo: 'Faz algo.' }],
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

test.describe('criação: versão E5 ou E5.5 por item', () => {
  test('sem o livro de 2024 ligado, a classe não tem escolha de versão', async ({ page }) => {
    await abrir(page, false)
    await proximo(page)
    await proximo(page)
    await expect(page.locator('h1')).toHaveText('Classe')
    await page.getByRole('radio', { name: /^Guerreiro/ }).check()
    await expect(page.getByRole('group', { name: 'Versão de Guerreiro' })).toHaveCount(0)
  })

  test('com o livro ligado, a classe aparece uma vez e a versão é escolhida embaixo', async ({ page }) => {
    await abrir(page, true)
    await proximo(page)
    await proximo(page)
    await expect(page.locator('h1')).toHaveText('Classe')
    await expect(page.getByRole('radio', { name: /^Guerreiro/ })).toHaveCount(1)
    await page.getByRole('radio', { name: /^Guerreiro/ }).check()
    const versao = page.getByRole('group', { name: 'Versão de Guerreiro' })
    await expect(versao).toBeVisible()
    await expect(versao.getByText('Surto de Teste')).toBeVisible()
    await versao.getByRole('radio', { name: /E5\.5/ }).check()
    await expect(versao.getByRole('radio', { name: /E5\.5/ })).toBeChecked()
    await versao.getByRole('radio', { name: /E5(?!\.)/ }).check()
    await expect(versao.getByRole('radio', { name: /E5(?!\.)/ })).toBeChecked()
  })
})
