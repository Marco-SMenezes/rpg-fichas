import { expect, test } from '@playwright/test'
import { guardarFichas } from './fichas'
import { ligarNuvem } from './nuvem-simulada'
import { criarPersonagem } from '../src/regras/dnd5e/motor/criacao'

const paladino = {
  ...criarPersonagem({
    nome: 'Teste',
    conceito: '',
    jogador: '',
    racaId: 'humano',
    subracaId: null,
    classeId: 'paladino',
    antecedenteId: 'soldado',
    metodoAtributos: 'manual',
    atributosBase: { for: 15, des: 10, con: 13, int: 9, sab: 11, car: 14 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
  }),
  id: 'pal',
}

test('Cura pelas Mãos gasta uma quantidade de uma vez', async ({ page }) => {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [paladino])
  await page.goto('#/p/pal')
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Combate', exact: true }).click()
  await page.getByRole('button', { name: 'Gastar…' }).click()
  const janela = page.getByRole('dialog', { name: 'Gastar da reserva' })
  await expect(janela.getByText('Sobram 5 pontos.')).toBeVisible()
  await janela.getByLabel('Quantos pontos').fill('3')
  await janela.getByRole('button', { name: 'Gastar 3', exact: true }).click()
  await expect(page.getByText('de 5').first()).toBeVisible()
  await page.getByRole('button', { name: 'Gastar…' }).click()
  await expect(page.getByRole('dialog', { name: 'Gastar da reserva' }).getByText('Sobram 2 pontos.')).toBeVisible()
})
