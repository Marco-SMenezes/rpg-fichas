import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem } from './nuvem-simulada'

// Antecedente inventado, só para testar o passo; nada do livro de verdade.
const LIVRO = {
  versao: 1,
  dados: {
    // Classe de 2024: é ela que faz a ficha ser E5.5.
    classes: [
      {
        id: 'classe-teste',
        nome: 'Classe de Teste',
        pagina: null,
        dadoDeVida: 10,
        resistencias: ['for', 'con'],
        armaduras: ['leve'],
        armas: { categorias: ['simples'], especificas: [] },
        ferramentas: [],
        pericias: { quantidade: 2, opcoes: ['atletismo', 'percepcao', 'historia'] },
        equipamentoFixo: [],
        equipamentoEscolhas: [],
        habilidades: [{ nivel: 1, id: 'h1', nome: 'Habilidade', pagina: null, resumo: 'Faz algo.' }],
        niveisIncremento: [4, 8, 12, 16, 19],
        nivelSubclasse: 3,
        nomeSubclasse: 'Subclasse',
      },
    ],
    antecedentes: [
      {
        id: 'origem-teste',
        nome: 'Origem de Teste',
        pagina: null,
        atributos: ['for', 'con', 'sab'],
        pericias: ['atletismo', 'intuicao'],
        ferramentas: [],
        idiomasExtras: 0,
        equipamento: [],
        moedasPo: 50,
        caracteristica: { id: 'origem-a', nome: 'Característica de Teste', resumo: 'Nada.', pagina: null },
      },
      {
        id: 'origem-talento',
        nome: 'Origem com Talento',
        pagina: null,
        atributos: ['for', 'con', 'sab'],
        talento: 'talento-de-teste',
        pericias: ['atletismo', 'intuicao'],
        ferramentas: [],
        idiomasExtras: 0,
        equipamento: [],
        moedasPo: 50,
        caracteristica: { id: 'origem-b', nome: 'Outra Característica', resumo: 'Nada.', pagina: null },
      },
    ],
    talentos: [
      {
        id: 'talento-de-teste',
        nome: 'Talento de Teste',
        pagina: null,
        resumo: 'Dá uma perícia à escolha.',
        categoria: 'origem',
        escolhas: [{ id: 'pericia1', rotulo: 'Perícia do talento', tipo: 'pericia' }],
        mecanicas: [{ pericias: ['escolha:pericia1'] }],
      },
    ],
  },
}

const proximo = (page: Page) => page.getByRole('button', { name: 'Próximo' }).click()

async function ateOAntecedente(page: Page, classe: 'E5' | 'E5.5' = 'E5.5') {
  await page.addInitScript((livro) => {
    localStorage.setItem('tomo:livro:phb24', JSON.stringify(livro))
    localStorage.setItem('tomo:meus-livros', '{"livro-phb24":true}')
  }, LIVRO)
  await ligarNuvem(page, {})
  await page.goto('#/novo')
  await page.getByLabel('Nome do personagem').fill('Bruna')
  await proximo(page)
  await page.getByRole('radio', { name: /^Humano( E5)? \+1/ }).check()
  await proximo(page)
  if (classe === 'E5') {
    await page.getByRole('radio', { name: /^Guerreiro/ }).check()
    await page.getByRole('radio', { name: /Defesa/ }).check()
  } else await page.getByRole('radio', { name: /^Classe de Teste/ }).check()
  await proximo(page)
  await expect(page.locator('h1')).toHaveText('Antecedente')
}

test.describe('criação: antecedente de 2024', () => {
  test('pede os aumentos de atributo e só deixa seguir com a escolha completa', async ({ page }) => {
    await ateOAntecedente(page)
    await page.getByRole('radio', { name: /^Origem de Teste/ }).check()
    await expect(page.getByText('Aumento de atributo do antecedente')).toBeVisible()
    await proximo(page)
    await expect(page.getByRole('alert').filter({ hasText: 'aumentos de atributo do antecedente' })).toBeVisible()

    await page.getByLabel('+2 em', { exact: true }).selectOption('con')
    await page.getByLabel('+1 em', { exact: true }).selectOption('for')
    await proximo(page)
    // A pendência dos aumentos saiu; o que sobra é o idioma extra do humano.
    await expect(page.getByRole('alert').filter({ hasText: 'aumentos de atributo do antecedente' })).toHaveCount(0)
    await expect(page.getByRole('alert').filter({ hasText: 'idiomas' })).toBeVisible()
  })

  test('antecedente de 2014 não mostra a escolha de aumentos', async ({ page }) => {
    await ateOAntecedente(page)
    await page.getByRole('radio', { name: /^Acólito/ }).check()
    await expect(page.getByText('Aumento de atributo do antecedente')).toHaveCount(0)
  })

  test('com classe E5 não pede aumentos que a ficha não somaria', async ({ page }) => {
    await ateOAntecedente(page, 'E5')
    await page.getByRole('radio', { name: /^Origem de Teste/ }).check()
    await expect(page.getByRole('heading', { name: 'Característica de Teste' })).toBeVisible()
    await expect(page.getByText('Aumento de atributo do antecedente')).toHaveCount(0)
    await proximo(page)
    await expect(page.getByRole('alert').filter({ hasText: 'idiomas' })).toBeVisible()
    await expect(page.getByRole('alert').filter({ hasText: 'aumentos de atributo do antecedente' })).toHaveCount(0)
  })

  test('antecedente com talento de Origem pede as escolhas do talento', async ({ page }) => {
    await ateOAntecedente(page)
    await page.getByRole('radio', { name: /^Origem com Talento/ }).check()
    await expect(page.getByText('Talento de Teste').first()).toBeVisible()
    await page.getByLabel('+2 em', { exact: true }).selectOption('con')
    await page.getByLabel('+1 em', { exact: true }).selectOption('for')
    await proximo(page)
    await expect(page.getByRole('alert').filter({ hasText: 'Talento de Teste: escolha perícia do talento' })).toBeVisible()
    await page.getByLabel('Perícia do talento').selectOption('religiao')
    await proximo(page)
    await expect(page.getByRole('alert').filter({ hasText: 'Talento de Teste' })).toHaveCount(0)
  })
})

test('com o livro de 2024 desligado, o antecedente dele não aparece', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await page.addInitScript((livro) => localStorage.setItem('tomo:livro:phb24', JSON.stringify(livro)), LIVRO)
  await page.goto('#/novo')
  await page.getByLabel('Nome do personagem').fill('Bruna')
  await proximo(page)
  await proximo(page)
  await proximo(page)
  await expect(page.locator('h1')).toHaveText('Antecedente')
  await expect(page.getByRole('radio', { name: /Criminoso|Acólito/ }).first()).toBeVisible()
  await expect(page.getByRole('radio', { name: /Origem de Teste/ })).toHaveCount(0)
})
