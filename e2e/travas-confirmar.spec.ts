import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem } from './nuvem-simulada'
import { criarPersonagem } from '../src/regras/dnd5e/motor/criacao'
import { calcularFicha } from '../src/regras/dnd5e/motor/ficha'
import { usarRecurso } from '../src/regras/dnd5e/motor/progressao'
import type { Personagem } from '../src/regras/dnd5e/tipos'

const guardada = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0] as Personagem)
const aviso = (page: Page) => page.getByText('Isso normalmente só volta com descanso.')
const botao = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const aba = (page: Page, name: string) => page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name, exact: true })

async function abrir(page: Page, ficha: Personagem) {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [ficha])
  await page.goto(`#/p/${ficha.id}`)
}

test.describe('o que só volta com descanso pede confirmação', () => {
  test('encher vida', async ({ page }) => {
    const g = guerreiro(1)
    await abrir(page, { ...g, estado: { ...g.estado, pvAtual: 2 } })
    await botao(page, 'Encher vida').first().click()
    await expect(aviso(page)).toBeVisible()
    await botao(page, 'Cancelar').click()
    expect((await guardada(page)).estado.pvAtual).toBe(2)
    await botao(page, 'Encher vida').first().click()
    await botao(page, 'Encher').click()
    await expect.poll(async () => (await guardada(page)).estado.pvAtual).toBe(calcularFicha(g).pvMaximo)
  })

  test('devolver uso de recurso; gastar segue em um toque', async ({ page }) => {
    const g = guerreiro(1)
    const r = calcularFicha(g).recursos[0]!
    await abrir(page, usarRecurso(g, r.id, 1))
    await aba(page, 'Combate').click()
    const gastos = async () => (await guardada(page)).estado.recursosGastos?.[r.id]
    await botao(page, `Aumentar ${r.nome} restantes`).click()
    await expect(aviso(page)).toBeVisible()
    await botao(page, 'Cancelar').click()
    expect(await gastos()).toBe(1)
    await botao(page, `Aumentar ${r.nome} restantes`).click()
    await botao(page, 'Devolver').click()
    await expect.poll(gastos).toBe(0)
    await botao(page, `Diminuir ${r.nome} restantes`).click()
    await expect.poll(gastos).toBe(1)
    await expect(aviso(page)).toHaveCount(0)
  })

  test('devolver espaço de magia; gastar segue em um toque', async ({ page }) => {
    const c = criarPersonagem({
      nome: 'Sara',
      conceito: '',
      jogador: '',
      racaId: 'humano',
      subracaId: null,
      classeId: 'clerigo',
      subclasseId: 'vida',
      antecedenteId: 'soldado',
      metodoAtributos: 'manual',
      atributosBase: { for: 10, des: 10, con: 12, int: 10, sab: 15, car: 10 },
      periciasEscolhidas: [],
      especializacoes: [],
      ferramentasEscolhidas: [],
      idiomasEscolhidos: [],
      equipamento: {},
    })
    await abrir(page, c)
    await aba(page, 'Magias').click()
    const gastos = async () => (await guardada(page)).estado.espacosGastos[0] ?? 0
    await botao(page, 'Espaço 1 de 1º círculo, disponível').click()
    await expect.poll(gastos).toBe(1)
    await expect(aviso(page)).toHaveCount(0)
    await botao(page, 'Espaço 1 de 1º círculo, gasto').click()
    await expect(aviso(page)).toBeVisible()
    await botao(page, 'Cancelar').click()
    expect(await gastos()).toBe(1)
    await botao(page, 'Espaço 1 de 1º círculo, gasto').click()
    await botao(page, 'Devolver').click()
    await expect.poll(gastos).toBe(0)
  })
})
