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
    atributosBase: { for: 10, des: 12, con: 12, int: 15, sab: 14, car: 10 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
  })
  return { ...p, id: 'pj-1', magias: magias.map((id) => ({ id, preparada: true })) }
}

async function abrir(page: Page, ficha: Personagem) {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [ficha])
  await page.goto(`#/p/${ficha.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Magias', exact: true }).click()
}

test('Mísseis Mágicos: escolhe o espaço, gasta e rola o dano', async ({ page }) => {
  const erros = vigiarErros(page)
  await abrir(page, mago(['misseis-magicos', 'raio-de-fogo']))
  await page.getByRole('button', { name: 'Conjurar', exact: true }).click()
  const janela = page.getByRole('dialog', { name: 'Mísseis Mágicos' })
  await expect(janela.getByText('3d4+3')).toBeVisible()
  await expect(janela.getByRole('button', { name: 'Rolar dano' })).toBeDisabled()
  await janela.getByRole('button', { name: 'Conjurar', exact: true }).click()
  await expect(janela.getByRole('button', { name: 'Conjurada' })).toBeDisabled()
  await janela.getByRole('button', { name: 'Rolar dano' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Espaço 1 de 1º círculo, gasto' })).toBeVisible()
  expect(erros).toEqual([])
})

test('truque de ataque rola sem gastar espaço', async ({ page }) => {
  await abrir(page, mago(['raio-de-fogo']))
  await page.getByRole('button', { name: 'Rolar', exact: true }).click()
  const janela = page.getByRole('dialog', { name: 'Raio de Fogo' })
  await expect(janela.getByRole('button', { name: 'Rolar ataque' })).toBeEnabled()
  await expect(janela.getByText('1d10')).toBeVisible()
  await janela.getByRole('button', { name: 'Rolar ataque' }).click()
  await janela.getByRole('button', { name: /Rolar dano/ }).click()
})

test('Bênção ligada soma 1d4 no ataque e Escudo da Fé sobe a CA', async ({ page }) => {
  await abrir(page, mago(['raio-de-fogo']))
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Geral', exact: true }).click()
  const grupo = page.getByRole('group', { name: 'Efeitos ativos' })
  await grupo.getByRole('button', { name: 'Bênção', exact: true }).click()
  await grupo.getByRole('button', { name: 'Escudo da Fé', exact: true }).click()
  await expect(page.getByText('Escudo da Fé. +2 na CA.')).toBeVisible()
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Magias', exact: true }).click()
  await page.getByRole('button', { name: 'Rolar', exact: true }).click()
  await page.getByRole('dialog', { name: 'Raio de Fogo' }).getByRole('button', { name: 'Rolar ataque' }).click()
  await expect(page.getByText(/Ataque: Raio de Fogo \(\+ Bênção\)/).first()).toBeVisible()
})
