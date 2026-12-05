import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { campanha, EU, ligarNuvem } from './nuvem-simulada'
import type { Personagem } from '../src/regras/dnd5e/tipos'

const REST = /\.supabase\.co\/rest\//
const botaoSubir = (page: Page) => page.getByRole('button', { name: 'Subir de nível' })

async function abrir(page: Page, ficha: Personagem, opcoes: { xpAutomatico?: boolean; vinculada?: boolean } = {}) {
  const { xpAutomatico = true, vinculada = true } = opcoes
  await ligarNuvem(page, {
    campanhas: [campanha({ id: 'c1', xp_automatico: xpAutomatico })],
    membros: vinculada ? [{ campanha_id: 'c1', usuario: EU, personagem_id: ficha.id }] : [],
  })
  await guardarFichas(page, [ficha])
  await page.goto(`#/p/${ficha.id}`)
}

test.describe('subir de nível sob XP automático', () => {
  test('travado sem XP, com o motivo à vista', async ({ page }) => {
    await abrir(page, guerreiro(1))
    await expect(botaoSubir(page)).toBeDisabled()
    await expect(page.getByText('Faltam 300 XP')).toBeVisible()
  })

  test('abre com XP suficiente', async ({ page }) => {
    await abrir(page, { ...guerreiro(1), xp: 300 })
    await expect(page.getByRole('progressbar')).toBeVisible()
    await expect(botaoSubir(page)).toBeEnabled()
  })

  test('abre com a liberação do mestre', async ({ page }) => {
    await abrir(page, { ...guerreiro(1), xp: 0, subidaLiberada: true })
    await expect(page.getByRole('progressbar')).toBeVisible()
    await expect(botaoSubir(page)).toBeEnabled()
  })

  test('campanha sem XP deixa livre e sem barra', async ({ page }) => {
    await abrir(page, guerreiro(1), { xpAutomatico: false })
    await expect(botaoSubir(page)).toBeEnabled()
    await expect(page.getByRole('progressbar')).toHaveCount(0)
  })

  test('ficha fora de campanha deixa livre e sem barra', async ({ page }) => {
    await abrir(page, guerreiro(1), { vinculada: false })
    await expect(botaoSubir(page)).toBeEnabled()
    await expect(page.getByRole('progressbar')).toHaveCount(0)
  })

  test('conta conectada e nuvem sem responder: o botão espera, com o motivo à vista', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [], membros: [] })
    await page.route(REST, () => {})
    await guardarFichas(page, [guerreiro(1)])
    await page.goto('#/p/guerreiro-1')
    await expect(page.getByText('Conferindo a campanha…').first()).toBeVisible()
    await expect(botaoSubir(page)).toBeDisabled()
  })

  test('falha sem resposta guardada: avisa e tenta de novo ao voltar para a aba', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [], membros: [] })
    await page.route(REST, (route) => route.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"fora do ar"}' }))
    await guardarFichas(page, [guerreiro(1)])
    await page.goto('#/p/guerreiro-1')
    await expect(page.getByText('Não deu para conferir a campanha. Verifique a internet.').first()).toBeVisible()
    await expect(botaoSubir(page)).toBeDisabled()
    await page.unroute(REST)
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(botaoSubir(page)).toBeEnabled()
    await expect(page.getByText(/conferir a campanha/)).toHaveCount(0)
  })

  test('com resposta guardada sem XP, a nuvem fora do ar deixa livre', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [], membros: [] })
    await page.route(REST, (route) => route.abort())
    await page.addInitScript(() => localStorage.setItem('tomo:sob-xp:guerreiro-1', '0'))
    await guardarFichas(page, [guerreiro(1)])
    await page.goto('#/p/guerreiro-1')
    await expect(botaoSubir(page)).toBeEnabled()
    await expect(page.getByText(/[Cc]onferi/)).toHaveCount(0)
  })

  test('sem conta o botão fica livre', async ({ page }) => {
    await ligarNuvem(page, { logado: false })
    await guardarFichas(page, [guerreiro(1)])
    await page.goto('#/p/guerreiro-1')
    await expect(botaoSubir(page)).toBeEnabled()
    await expect(page.getByText(/[Cc]onferi/)).toHaveCount(0)
  })

  test('nuvem fora do ar mantém a última resposta guardada no aparelho', async ({ page }) => {
    await ligarNuvem(page, {
      campanhas: [campanha({ id: 'c1', xp_automatico: true })],
      membros: [{ campanha_id: 'c1', usuario: EU, personagem_id: 'guerreiro-1' }],
    })
    await page.route(/\.supabase\.co\/rest\//, (route) => route.abort())
    await page.addInitScript(() => localStorage.setItem('tomo:sob-xp:guerreiro-1', '1'))
    await guardarFichas(page, [guerreiro(1)])
    await page.goto('#/p/guerreiro-1')
    await page.waitForTimeout(500)
    await expect(botaoSubir(page)).toBeDisabled()
    await expect(page.getByText('Faltam 300 XP')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('tomo:sob-xp:guerreiro-1'))).toBe('1')
  })

  test('no nível 20 a barra diz Nível máximo e não há "Faltam"', async ({ page }) => {
    await abrir(page, guerreiro(20))
    await expect(page.getByRole('progressbar')).toBeVisible()
    await expect(page.getByText('Nível máximo')).toBeVisible()
    await expect(botaoSubir(page)).toBeDisabled()
    await expect(page.getByText(/Faltam/)).toHaveCount(0)
  })

  test('a barra mostra o progresso dentro do nível', async ({ page }) => {
    // Nível 2 começa em 300 e o 3 em 900: meta 600; com 450 de XP, 150 dentro do nível.
    await abrir(page, { ...guerreiro(2), xp: 450 })
    const barra = page.getByRole('progressbar')
    await expect(barra).toHaveAttribute('aria-valuenow', '150')
    await expect(barra).toHaveAttribute('aria-valuemin', '0')
    await expect(barra).toHaveAttribute('aria-valuemax', '600')
    await expect(barra).toHaveAccessibleName(/nível/i)
    await expect(page.getByText('450 / 900 XP')).toBeVisible()
  })
})

test.describe('o bloco Evolução respeita o travamento do XP', () => {
  const irParaEvolucao = (page: Page) =>
    page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Habilidades' }).click()
  const naTrilha = (page: Page) => page.locator('.trilha__topo').getByRole('button', { name: 'Subir de nível' })

  test('o botão do bloco fica travado com o motivo, e libera com XP', async ({ page }) => {
    await abrir(page, guerreiro(1))
    await irParaEvolucao(page)
    await expect(naTrilha(page)).toBeDisabled()
    await expect(page.locator('.trilha__topo').getByText('Faltam 300 XP, ou peça ao mestre.')).toBeVisible()
  })

  test('com XP suficiente o botão do bloco abre o diálogo', async ({ page }) => {
    await abrir(page, { ...guerreiro(1), xp: 300 })
    await irParaEvolucao(page)
    await expect(naTrilha(page)).toBeEnabled()
    await naTrilha(page).click()
    await expect(page.getByRole('dialog', { name: /º nível/ })).toBeVisible()
  })
})

test('XP aplicado de um recado aparece como "+N XP" até ser dispensado', async ({ page }) => {
  const ficha = guerreiro(1)
  const nuvem = await ligarNuvem(page, {
    campanhas: [campanha({ id: 'c1', xp_automatico: true })],
    membros: [{ campanha_id: 'c1', usuario: EU, personagem_id: ficha.id }],
  })
  await guardarFichas(page, [ficha])
  await page.goto(`#/p/${ficha.id}`)
  await expect(page.getByRole('progressbar')).toBeVisible()
  await expect(page.getByText(/^\+\d+ XP/)).toHaveCount(0)
  nuvem.tabela('ajustes_de_nivel').push({ id: 1, campanha_id: 'c1', usuario: EU, personagem_id: ficha.id, xp: 80, liberar: null, aplicado: false })
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('status').getByText('+80 XP')).toBeVisible()
  await expect(page.getByText('80 / 300 XP')).toBeVisible()
  await page.getByRole('button', { name: 'Dispensar aviso de XP' }).click()
  await expect(page.getByText('+80 XP')).toHaveCount(0)
})
