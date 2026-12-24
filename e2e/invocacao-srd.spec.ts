import { expect, test, type Page } from '@playwright/test'
import { guardarFichas } from './fichas'
import { ligarNuvem, vigiarErros } from './nuvem-simulada'
import { criarPersonagem } from '../src/regras/dnd5e/motor/criacao'
import type { Personagem } from '../src/regras/dnd5e/tipos'

function mago(magias: string[]): Personagem {
  const p = criarPersonagem({
    nome: 'Teste',
    conceito: '',
    jogador: '',
    racaId: 'humano',
    subracaId: null,
    classeId: 'mago',
    subclasseId: null,
    antecedenteId: 'soldado',
    metodoAtributos: 'manual',
    atributosBase: { for: 10, des: 12, con: 12, int: 16, sab: 10, car: 10 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
  })
  return { ...p, id: 'pj-1', nivel: 9, magias: magias.map((id) => ({ id, preparada: true })) }
}

async function abrir(page: Page, ficha: Personagem) {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [ficha])
  await page.goto(`#/p/${ficha.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Magias', exact: true }).click()
}

const previa = async (page: Page, nome: string) => {
  if (process.env.PREVIA) await page.screenshot({ path: `${process.env.PREVIA}/${nome}-${test.info().project.name}.png`, fullPage: true })
}

test('Animar Objetos: gasta os 10 pontos por tamanho e chama cada objeto', async ({ page }) => {
  const erros = vigiarErros(page)
  await abrir(page, mago(['animar-objetos']))
  await page.getByRole('button', { name: 'Conjurar', exact: true }).click()
  const janela = page.getByRole('dialog', { name: 'Animar Objetos' })
  await janela.getByRole('button', { name: 'Conjurar', exact: true }).click()
  await expect(janela).toContainText('Objetos: 0 de 10')
  const tamanho = janela.getByRole('group', { name: 'Tamanho' })
  await tamanho.getByRole('button', { name: 'Grande' }).click()
  await expect(janela).toContainText('CA 10 · 50 PV')
  await janela.getByRole('button', { name: 'Chamar', exact: true }).click()
  await janela.getByRole('button', { name: /^Chamar outro/ }).click()
  await expect(janela).toContainText('Objetos: 8 de 10')
  await tamanho.getByRole('button', { name: 'Enorme' }).click()
  await expect(janela.getByRole('button', { name: /^Chamar/ })).toBeDisabled()
  await tamanho.getByRole('button', { name: 'Pequeno' }).click()
  await janela.getByRole('button', { name: /^Chamar outro/ }).click()
  await previa(page, 'animar-objetos')
  await page.keyboard.press('Escape')
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Combate', exact: true }).click()
  const bloco = page.getByRole('region', { name: 'Invocações' })
  await expect(bloco).toContainText('Objeto animado (Grande)')
  await expect(bloco).toContainText('Objeto animado (Pequeno)')
  expect(erros).toEqual([])
})

test('Animar Mortos: um no 3º círculo e dois a mais por círculo acima', async ({ page }) => {
  const erros = vigiarErros(page)
  await abrir(page, mago(['animar-mortos']))
  await page.getByRole('button', { name: 'Conjurar', exact: true }).click()
  const janela = page.getByRole('dialog', { name: 'Animar mortos' })
  await janela.getByLabel('Espaço de magia').selectOption('5')
  await janela.getByRole('button', { name: 'Conjurar', exact: true }).click()
  await expect(janela).toContainText('chamadas 0 de 5')
  await expect(janela.getByRole('button', { name: /^Esqueleto ND/ })).toBeEnabled()
  await janela.getByRole('button', { name: /^Zumbi ND/ }).click()
  await previa(page, 'animar-mortos')
  expect(erros).toEqual([])
})

test('Convocar Familiar: só as formas do livro, uma criatura', async ({ page }) => {
  const erros = vigiarErros(page)
  await abrir(page, mago(['convocar-familiar']))
  await page.getByRole('button', { name: 'Conjurar', exact: true }).click()
  const janela = page.getByRole('dialog', { name: 'Convocar Familiar' })
  await janela.getByRole('button', { name: 'Conjurar', exact: true }).click()
  await expect(janela.getByRole('button', { name: /^Gato ND/ })).toBeEnabled()
  await expect(janela.getByRole('button', { name: /^Lobo ND/ })).toHaveCount(0)
  await janela.getByRole('button', { name: /^Gato ND/ }).click()
  await expect(janela.getByRole('button', { name: /^Coruja ND/ })).toBeDisabled()
  await previa(page, 'familiar')
  expect(erros).toEqual([])
})

test('Vitalidade Falsa e Sono chamam o resultado pelo nome certo', async ({ page }) => {
  const erros = vigiarErros(page)
  await abrir(page, mago(['vitalidade-falsa', 'sono']))
  await page.getByRole('button', { name: 'Conjurar', exact: true }).last().click()
  const falsa = page.getByRole('dialog', { name: 'Vitalidade Falsa' })
  await falsa.getByRole('button', { name: 'Conjurar', exact: true }).click()
  await expect(falsa.getByRole('button', { name: 'Rolar PV temporários' })).toBeEnabled()
  await expect(falsa).toContainText('PV temporários 1d4+4')
  await previa(page, 'vitalidade-falsa')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Conjurar', exact: true }).first().click()
  const sono = page.getByRole('dialog', { name: 'Sono' })
  await sono.getByRole('button', { name: 'Conjurar', exact: true }).click()
  await expect(sono).toContainText('Total 5d8 de PV afetados')
  expect(erros).toEqual([])
})
