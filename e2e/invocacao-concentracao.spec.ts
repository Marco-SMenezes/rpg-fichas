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

const aba = (page: Page, nome: string) => page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: nome, exact: true }).click()

const previa = async (page: Page, nome: string) => {
  if (process.env.PREVIA) await page.screenshot({ path: `${process.env.PREVIA}/${nome}-${test.info().project.name}.png` })
}

test('ao encerrar a concentração, avisa e deixa a criatura na ficha', async ({ page }) => {
  const erros = vigiarErros(page)
  const ficha = mago(['conjurar-elemental'])
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [ficha])
  await page.goto(`#/p/${ficha.id}`)
  await aba(page, 'Magias')
  await page.getByRole('button', { name: 'Conjurar', exact: true }).click()
  const janela = page.getByRole('dialog', { name: 'Conjurar Elemental' })
  await janela.getByRole('button', { name: 'Conjurar', exact: true }).click()
  await janela.getByRole('button', { name: /^Elemental da Terra/ }).click()
  await page.keyboard.press('Escape')

  const aviso = page.getByRole('alert').filter({ hasText: 'Concentração encerrada' })
  await expect(aviso).toHaveCount(0)
  await aba(page, 'Geral')
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click()
  await expect(aviso).toContainText('Elemental da Terra: não some e fica hostil.')
  await previa(page, 'aviso')

  await aviso.getByRole('button', { name: 'Ok' }).click()
  await expect(aviso).toHaveCount(0)
  await aba(page, 'Combate')
  const bloco = page.getByRole('region', { name: 'Invocações' })
  await expect(bloco).toContainText('Elemental da Terra')
  await expect(bloco).toContainText('Sem concentração: não some e fica hostil.')
  await bloco.scrollIntoViewIfNeeded()
  await previa(page, 'cartao')
  expect(erros).toEqual([])
})
