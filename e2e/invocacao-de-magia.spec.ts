import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { guardarFichas } from './fichas'
import { ligarNuvem, vigiarErros } from './nuvem-simulada'
import { criarPersonagem } from '../src/regras/dnd5e/motor/criacao'
import { ESPIRITO_DE_TESTE } from '../src/regras/dnd5e/testes/invocacaoDeTeste'
import type { Personagem } from '../src/regras/dnd5e/tipos'

const phb14 = JSON.parse(readFileSync(new URL('../src/regras/dnd5e/testes/phb14-teste.json', import.meta.url), 'utf8'))

function druida(magias: string[]): Personagem {
  const p = criarPersonagem({
    nome: 'Teste',
    conceito: '',
    jogador: '',
    racaId: 'humano',
    subracaId: null,
    classeId: 'druida',
    subclasseId: null,
    antecedenteId: 'soldado',
    metodoAtributos: 'manual',
    atributosBase: { for: 10, des: 12, con: 12, int: 10, sab: 16, car: 10 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
  })
  return { ...p, id: 'pj-1', nivel: 9, magias: magias.map((id) => ({ id, preparada: true })) }
}

async function abrir(page: Page, ficha: Personagem) {
  const livro = structuredClone(phb14)
  livro.magias.push({
    ...livro.magias[0],
    id: 'espirito-de-teste',
    nome: 'Espírito de Teste',
    nivel: 2,
    concentracao: true,
    classes: ['druida'],
    invocacao: { espirito: ESPIRITO_DE_TESTE },
  })
  await ligarNuvem(page, { logado: false })
  await page.addInitScript((dados) => localStorage.setItem('tomo:livro:phb14', JSON.stringify({ versao: 1, dados })), livro)
  await guardarFichas(page, [ficha])
  await page.goto(`#/p/${ficha.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Magias', exact: true }).click()
}

test('Conjurar Animais: escolhe a quantidade por ND e chama as feras', async ({ page }) => {
  const erros = vigiarErros(page)
  await abrir(page, druida(['conjurar-animais']))
  await page.getByRole('button', { name: 'Conjurar', exact: true }).click()
  const janela = page.getByRole('dialog', { name: 'Conjurar Animais' })
  await expect(janela.getByRole('button', { name: 'Chamar criatura' })).toHaveCount(0)
  await janela.getByRole('group', { name: 'Quantidade e ND' }).getByRole('button', { name: '2 × ND 1' }).click()
  await expect(janela.getByRole('button', { name: /^Lobo ND/ })).toBeDisabled()
  await janela.getByRole('button', { name: 'Conjurar', exact: true }).click()
  await janela.getByRole('button', { name: /^Lobo ND/ }).click()
  await janela.getByRole('button', { name: /^Lobo ND/ }).click()
  await expect(janela.getByRole('button', { name: /^Lobo ND/ })).toBeDisabled()
  if (process.env.PREVIA) await page.screenshot({ path: `${process.env.PREVIA}/conjurar-animais-${test.info().project.name}.png`, fullPage: true })
  await page.keyboard.press('Escape')
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Combate', exact: true }).click()
  const bloco = page.getByRole('region', { name: 'Invocações' })
  await expect(bloco).toContainText('Lobo')
  await expect(bloco).toContainText('Lobo 2')
  expect(erros).toEqual([])
})

test('magia de livro com espírito: nasce com a vida e o dano do círculo do espaço', async ({ page }) => {
  const erros = vigiarErros(page)
  await abrir(page, druida(['espirito-de-teste']))
  await page.getByRole('button', { name: 'Conjurar', exact: true }).click()
  const janela = page.getByRole('dialog', { name: 'Espírito de Teste' })
  await janela.getByLabel('Espaço de magia').selectOption('4')
  await janela.getByRole('group', { name: 'Forma' }).getByRole('button', { name: 'Beta' }).click()
  await expect(janela).toContainText('CA 16 · 28 PV')
  await janela.getByRole('button', { name: 'Conjurar', exact: true }).click()
  await janela.getByRole('button', { name: 'Chamar o espírito' }).click()
  if (process.env.PREVIA) await page.screenshot({ path: `${process.env.PREVIA}/espirito-${test.info().project.name}.png`, fullPage: true })
  await page.keyboard.press('Escape')
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Combate', exact: true }).click()
  const bloco = page.getByRole('region', { name: 'Invocações' })
  await expect(bloco).toContainText('Espírito de Teste (Beta)')
  await expect(bloco).toContainText('28 / 28 PV')
  await expect(bloco).toContainText('1d6+5')
  expect(erros).toEqual([])
})
