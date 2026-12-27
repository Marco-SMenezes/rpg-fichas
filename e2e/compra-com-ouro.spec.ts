import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { ligarNuvem, vigiarErros } from './nuvem-simulada'

const phb14 = JSON.parse(readFileSync(new URL('../src/regras/dnd5e/testes/phb14-teste.json', import.meta.url), 'utf8'))

// Classe inventada no lugar do Bárbaro 2024, com a opção de levar só o ouro.
const PHB24 = {
  classes: [
    {
      id: 'barbaro-24',
      nome: 'Bárbaro',
      pagina: null,
      dadoDeVida: 12,
      resistencias: ['for', 'con'],
      armaduras: ['leve'],
      armas: { categorias: ['simples', 'marcial'], especificas: [] },
      ferramentas: [],
      pericias: { quantidade: 2, opcoes: ['atletismo', 'natureza', 'sobrevivencia'] },
      equipamentoFixo: [],
      equipamentoEscolhas: [
        {
          id: 'inicial',
          opcoes: [
            { rotulo: 'A: machado grande e 15 po', itens: [{ itemId: 'machadoGrande', quantidade: 1 }], moedasPo: 15 },
            { rotulo: 'B: 75 po no lugar do equipamento', itens: [], moedasPo: 75 },
          ],
        },
      ],
      habilidades: [{ nivel: 1, id: 'h1', nome: 'Fúria de Teste', pagina: null, resumo: 'Faz algo.' }],
      niveisIncremento: [4, 8],
      nivelSubclasse: 3,
      nomeSubclasse: 'Trilha',
    },
  ],
}

const proximo = (page: Page) => page.getByRole('button', { name: 'Próximo' }).click()
const titulo = (page: Page) => page.locator('h1')

async function ateOEquipamento(page: Page, versao: RegExp) {
  await page.addInitScript(
    ([livro14, livro24]) => {
      localStorage.setItem('tomo:livro:phb14', livro14 as string)
      localStorage.setItem('tomo:livro:phb24', livro24 as string)
      localStorage.setItem('tomo:meus-livros', '{"livro-phb24":true}')
    },
    [
      JSON.stringify({ versao: 2, dados: { ...phb14, riquezaInicial: { barbaro: { dados: 2, faces: 4, vezes: 10 } } } }),
      JSON.stringify({ versao: 1, dados: PHB24 }),
    ] as const,
  )
  await ligarNuvem(page, {})
  await page.goto('#/novo')
  await page.getByLabel('Nome do personagem').fill('Brida')
  await proximo(page)
  await proximo(page)
  await page.getByRole('radio', { name: /^Bárbaro/ }).check()
  await page.getByRole('group', { name: 'Versão de Bárbaro' }).getByRole('radio', { name: versao }).check()
  await proximo(page)
  // Antecedente, atributos e perícias: o que já vem marcado serve.
  await expect(titulo(page)).toHaveText('Antecedente')
  await page.getByRole('radio', { name: /^Soldado/ }).check()
  await page.getByRole('group', { name: 'Um tipo de kit de jogo' }).getByRole('radio', { name: /^Conjunto de dados/ }).check()
  // Numa classe 5.5 com antecedente e espécie 5.0, o aumento de atributo é escolhido aqui.
  if (await page.getByLabel('+2 em', { exact: true }).isVisible()) {
    await page.getByLabel('+2 em', { exact: true }).selectOption('for')
    await page.getByLabel('+1 em', { exact: true }).selectOption('con')
  }
  await proximo(page)
  await proximo(page)
  await expect(titulo(page)).toHaveText('Perícias')
  await page.getByRole('checkbox', { name: /^Natureza/ }).check()
  await page.getByRole('checkbox', { name: /^Sobrevivência/ }).check()
  await proximo(page)
  await expect(titulo(page)).toHaveText('Equipamento')
}

const somar = async (page: Page, item: string, vezes = 1) => {
  for (let i = 0; i < vezes; i++) await page.getByRole('button', { name: `Aumentar quantidade de ${item}`, exact: true }).click()
}

async function criar(page: Page) {
  await proximo(page)
  await proximo(page)
  await page.getByRole('button', { name: 'Criar personagem' }).click()
  await expect(page).toHaveURL(/#\/p\//)
  return page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1') ?? '[]')[0])
}

test('5.5: a opção de ouro deixa comprar duas cimitarras', async ({ page }, info) => {
  const erros = vigiarErros(page)
  await ateOEquipamento(page, /E5\.5/)
  // Ficando com o equipamento, já dá para gastar os 15 po da classe e os 10 do soldado.
  await expect(page.getByText('sobram 25 po')).toBeVisible()
  await page.getByRole('radio', { name: /^B: 75 po/ }).check()
  await somar(page, 'Cimitarra', 2)
  await page.getByRole('button', { name: /^Cimitarra / }).click()
  await expect(page.getByText('Dano 1d6 cortante.')).toBeVisible()
  await page.screenshot({ path: info.outputPath('loja-55.png'), fullPage: true })
  const p = await criar(page)
  expect(p.inventario.find((i: { itemId: string }) => i.itemId === 'cimitarra').quantidade).toBe(2)
  // 75 da classe + 10 do soldado - 50 das duas cimitarras.
  expect(p.moedas.po).toBe(35)
  expect(erros).toEqual([])
})

test('2014: rola o ouro e compra no lugar do equipamento', async ({ page }, info) => {
  const erros = vigiarErros(page)
  // 2d4 sempre no máximo: 80 po.
  await page.addInitScript(() => {
    Math.random = () => 0.99
  })
  await ateOEquipamento(page, /E5(?!\.)/)
  await page.getByRole('button', { name: 'Comprar com ouro' }).click()
  await expect(page.getByText('sobram 80 po')).toBeVisible()
  await somar(page, 'Cimitarra', 2)
  await expect(page.getByText('sobram 30 po')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aumentar quantidade de Espada longa', exact: true })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Aumentar quantidade de Besta de mão', exact: true })).toBeDisabled()
  await page.screenshot({ path: info.outputPath('loja-2014.png'), fullPage: true })
  const p = await criar(page)
  expect(p.inventario.map((i: { itemId: string; quantidade: number }) => [i.itemId, i.quantidade])).toEqual([['cimitarra', 2]])
  expect(p.moedas.po).toBe(30)
  expect(erros).toEqual([])
})
