import { expect, test, type Page } from '@playwright/test'
import { EU, ligarNuvem, OUTRO, participante, type NuvemSimulada } from './nuvem-simulada'

const ESPERA = 600

/** Toda gravação em participantes e segredos demora ESPERA ms, para dar tempo de ver o que a tela mostra no meio. */
async function redeLenta(page: Page) {
  await page.route(/\/rest\/v1\/(participantes|segredos_do_combate|ajustes_de_vida)/, async (route) => {
    if (['PATCH', 'POST'].includes(route.request().method())) await new Promise((r) => setTimeout(r, ESPERA))
    await route.fallback()
  })
}

const aliada = (pv = 10) =>
  participante({
    id: 'lia',
    nome: 'Capitã Lia',
    usuario: null,
    personagem_id: null,
    pv,
    pv_max: 20,
    morte_sucessos: null,
    morte_falhas: null,
    iniciativa: 15,
  })
const botao = (page: Page, rotulo: string) => page.getByRole('button', { name: rotulo })
const vidaDe = (page: Page, nome: string) => page.getByRole('button', { name: new RegExp(`^Vida de ${nome}: `) })

async function abrir(page: Page, participantes = [aliada()]): Promise<NuvemSimulada> {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}], participantes })
  await redeLenta(page)
  await page.goto('#/c/c1/combate')
  return nuvem
}

test.describe('a vida muda na hora, antes de a nuvem responder', () => {
  test('um toque muda o número na tela de imediato e a nuvem recebe depois', async ({ page }) => {
    const nuvem = await abrir(page)
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('10/20')
    await botao(page, 'Dar 1 PV a Capitã Lia').click()
    // Logo depois do toque, bem antes da gravação lenta terminar, a tela já mostra o valor novo.
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('11/20', { timeout: 300 })
    expect(nuvem.tabela('participantes')[0]!.pv).toBe(10)
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv, { timeout: 5000 }).toBe(11)
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('11/20')
  })

  test('toques seguidos se somam: a tela acompanha e a nuvem recebe o total, com poucas gravações', async ({ page }) => {
    const nuvem = await abrir(page)
    for (let i = 0; i < 4; i++) await botao(page, 'Dar 1 PV a Capitã Lia').click()
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('14/20', { timeout: 300 })
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv, { timeout: 8000 }).toBe(14)
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('14/20')
    // Quatro toques viram no máximo duas gravações (a primeira e a que juntou o resto).
    expect(nuvem.chamadas.filter((c) => c === 'PATCH participantes')).toHaveLength(2)
  })

  test('dano e cura misturados chegam ao valor certo', async ({ page }) => {
    const nuvem = await abrir(page)
    await botao(page, 'Dar 1 PV a Capitã Lia').click()
    await botao(page, 'Dar 1 PV a Capitã Lia').click()
    await botao(page, 'Tirar 1 PV de Capitã Lia').click()
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('11/20', { timeout: 300 })
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv, { timeout: 8000 }).toBe(11)
  })

  test('digitar o valor da vida também muda na hora', async ({ page }) => {
    const nuvem = await abrir(page)
    await vidaDe(page, 'Capitã Lia').click()
    await page.getByLabel('Vida nova de Capitã Lia').fill('5')
    await page.getByLabel('Vida nova de Capitã Lia').press('Enter')
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('5/20', { timeout: 300 })
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv, { timeout: 5000 }).toBe(5)
  })

  test('monstro: a vida (que fica no segredo do mestre) também muda na hora e soma', async ({ page }) => {
    const nuvem = await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: EU }],
      combates: [{}],
      participantes: [
        participante({ id: 'orc', nome: 'Orc 1', tipo: 'monstro', usuario: null, personagem_id: null, pv: null, pv_max: null, ca: null }),
      ],
    })
    nuvem.tabela('segredos_do_combate').push({ participante_id: 'orc', pv: 15, pv_max: 15, pv_temp: 0, ca: 13, condicoes: [], monstro: {} })
    await redeLenta(page)
    await page.goto('#/c/c1/combate')
    await expect(vidaDe(page, 'Orc 1')).toContainText('15/15')
    for (let i = 0; i < 3; i++) await botao(page, 'Tirar 1 PV de Orc 1').click()
    await expect(vidaDe(page, 'Orc 1')).toContainText('12/15', { timeout: 300 })
    await expect.poll(() => nuvem.tabela('segredos_do_combate')[0]!.pv, { timeout: 8000 }).toBe(12)
  })

  test('jogador: o mestre vê o número mudar na hora e o aparelho do jogador recebe a soma dos ajustes', async ({ page }) => {
    const nuvem = await abrir(page, [participante({ id: 'ana', nome: 'Ana', usuario: OUTRO, personagem_id: 'f-ana', pv: 10, pv_max: 20 })])
    for (let i = 0; i < 3; i++) await botao(page, 'Dar 1 PV a Ana').click()
    await expect(vidaDe(page, 'Ana')).toContainText('13/20', { timeout: 300 })
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv, { timeout: 8000 }).toBe(13)
    const soma = nuvem.tabela('ajustes_de_vida').reduce((total, a) => total + Number(a.delta), 0)
    expect(soma).toBe(3)
  })

  test('se a gravação falha, o número volta ao valor real e aparece o erro', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}], participantes: [aliada()] })
    await page.route(/\/rest\/v1\/participantes/, async (route) => {
      if (route.request().method() === 'PATCH')
        return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'falhou' }) })
      return route.fallback()
    })
    await page.goto('#/c/c1/combate')
    await botao(page, 'Dar 1 PV a Capitã Lia').click()
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('11/20', { timeout: 300 })
    // O erro precisa ficar na tela: depois da falha o combate é relido da nuvem, e essa releitura não pode apagar a mensagem.
    await page.waitForTimeout(1000)
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('10/20')
    expect(nuvem.tabela('participantes')[0]!.pv).toBe(10)
  })

  test('o erro de um novo toque bem-sucedido substitui o anterior: a mensagem velha some quando o mestre tenta de novo', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}], participantes: [aliada()] })
    let falhar = true
    await page.route(/\/rest\/v1\/participantes/, async (route) => {
      if (route.request().method() === 'PATCH' && falhar)
        return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'falhou' }) })
      return route.fallback()
    })
    await page.goto('#/c/c1/combate')
    await botao(page, 'Dar 1 PV a Capitã Lia').click()
    await page.waitForTimeout(800)
    await expect(page.getByRole('alert')).toBeVisible()
    falhar = false
    await botao(page, 'Dar 1 PV a Capitã Lia').click()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  test('o erro de qualquer outro botão do combate (Próximo turno) também não some sozinho', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{ vez: 'lia' }], participantes: [aliada()] })
    await page.route(/\/rest\/v1\/combates/, async (route) => {
      if (route.request().method() === 'PATCH')
        return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'falhou' }) })
      return route.fallback()
    })
    await page.goto('#/c/c1/combate')
    await page.getByRole('button', { name: /Próximo turno/ }).click()
    await page.waitForTimeout(1000)
    await expect(page.getByRole('alert')).toBeVisible()
  })

  test('toque com a releitura da nuvem ainda em andamento não perde a soma', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}], participantes: [aliada()] })
    // Gravar é rápido e reler é lento: as releituras de dois toques seguidos ficam abertas ao mesmo tempo.
    await page.route(/\/rest\/v1\/(participantes|segredos_do_combate)/, async (route) => {
      if (route.request().method() === 'GET') await new Promise((r) => setTimeout(r, 500))
      await route.fallback()
    })
    await page.goto('#/c/c1/combate')
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('10/20')
    await botao(page, 'Dar 1 PV a Capitã Lia').click()
    await page.waitForTimeout(150)
    await botao(page, 'Dar 1 PV a Capitã Lia').click()
    await page.waitForTimeout(150)
    for (let i = 0; i < 6; i++) {
      await botao(page, 'Dar 1 PV a Capitã Lia').click()
      await page.waitForTimeout(150)
    }
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv, { timeout: 8000 }).toBe(18)
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('18/20')
  })

  test('uma releitura mais nova em andamento não mostra a vida de antes quando os toques terminam', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}], participantes: [aliada()] })
    await page.goto('#/c/c1/combate')
    await expect(vidaDe(page, 'Capitã Lia')).toContainText('10/20')
    // Daqui em diante reler é lento (no celular, com sinal fraco). Outra releitura começa logo depois da dos toques,
    // como acontece quando a nuvem avisa da própria gravação.
    await page.route(/\/rest\/v1\/(participantes|segredos_do_combate|combates|historico_do_combate)/, async (route) => {
      if (route.request().method() === 'GET') await new Promise((r) => setTimeout(r, 700))
      await route.fallback()
    })
    for (let i = 0; i < 5; i++) await botao(page, 'Dar 1 PV a Capitã Lia').click()
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv, { timeout: 5000 }).toBe(15)
    await page.waitForTimeout(100)
    await page.getByRole('button', { name: /Próximo turno/ }).click()
    const vistos: string[] = []
    for (let i = 0; i < 100; i++) {
      vistos.push((await vidaDe(page, 'Capitã Lia').textContent()) ?? '')
      await page.waitForTimeout(40)
    }
    expect(vistos.filter((v) => !v.includes('15/20'))).toEqual([])
  })
})
