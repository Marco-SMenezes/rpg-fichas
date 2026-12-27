import { expect, test, type Page } from '@playwright/test'
import { EU, ligarNuvem, OUTRO, type NuvemSimulada } from './nuvem-simulada'

const membroDnd = { campanha_id: 'c1', usuario: OUTRO, apelido: 'Bia', personagem_id: 'f1', sistema: 'dnd5e', nivel: 3, xp: 1240 }

async function abrir(page: Page, opcoes: { xp?: boolean; mestre?: boolean; membros?: Record<string, unknown>[] } = {}): Promise<NuvemSimulada> {
  const nuvem = await ligarNuvem(page, {
    campanhas: [{ id: 'c1', nome: 'Mesa', mestre: opcoes.mestre === false ? OUTRO : EU, xp_automatico: opcoes.xp ?? true }],
    membros: opcoes.membros ?? [membroDnd],
  })
  await page.goto('#/c/c1')
  return nuvem
}

const campo = (page: Page, nome = 'Bia') => page.getByLabel(`XP para ${nome}`, { exact: true })
const darXp = (page: Page, nome = 'Bia') => page.getByRole('button', { name: `Dar XP a ${nome}`, exact: true })
const menu = (page: Page) => page.getByRole('button', { name: 'Mais ações de Bia', exact: true })
const liberar = (page: Page) => page.getByRole('menuitem', { name: /^(Liberar subida|Subida liberada)/ })
const abrirXp = async (page: Page) => {
  await menu(page).click()
  await page.getByRole('menuitem', { name: /^Dar XP/ }).click()
}
const escolherLiberar = async (page: Page) => {
  await menu(page).click()
  await liberar(page).click()
}

test.describe('Mesa: XP e subida de nível', () => {
  test('mostra o nível e o XP da ficha', async ({ page }) => {
    await abrir(page)
    await menu(page).click()
    await expect(page.getByText('Nível 3 · 1.240 XP')).toBeVisible()
  })

  test('dar XP grava o recado', async ({ page }) => {
    const nuvem = await abrir(page)
    await abrirXp(page)
    await campo(page).fill('120')
    await darXp(page).click()
    await expect.poll(() => nuvem.tabela('ajustes_de_nivel').length).toBe(1)
    expect(nuvem.tabela('ajustes_de_nivel')[0]).toMatchObject({ campanha_id: 'c1', usuario: OUTRO, personagem_id: 'f1', xp: 120 })
    await expect(campo(page)).toHaveCount(0)
  })

  test('liberar grava o recado de liberação', async ({ page }) => {
    const nuvem = await abrir(page)
    await escolherLiberar(page)
    await expect.poll(() => nuvem.tabela('ajustes_de_nivel').length).toBe(1)
    expect(nuvem.tabela('ajustes_de_nivel')[0]).toMatchObject({ usuario: OUTRO, personagem_id: 'f1', liberar: true })
  })

  test('mostra aguardando enquanto pendente', async ({ page }) => {
    const nuvem = await abrir(page)
    await expect(page.getByText('aguardando o aparelho de Bia')).toHaveCount(0)
    await abrirXp(page)
    await campo(page).fill('50')
    await darXp(page).click()
    await expect(page.getByText('aguardando o aparelho de Bia')).toBeVisible()
    expect(nuvem.tabela('ajustes_de_nivel')).toHaveLength(1)
  })

  test('aguardando some e o XP da mesa acompanha quando o jogador aplica o recado', async ({ page }) => {
    const nuvem = await abrir(page)
    await abrirXp(page)
    await campo(page).fill('50')
    await darXp(page).click()
    await expect(page.getByText('aguardando o aparelho de Bia')).toBeVisible()
    // O aparelho da Bia aplicou o recado e sincronizou a ficha.
    nuvem.tabela('ajustes_de_nivel')[0]!.aplicado = true
    nuvem.tabela('membros')[0]!.xp = 1290
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.getByText('aguardando o aparelho de Bia')).toHaveCount(0)
    await menu(page).click()
    await expect(page.getByText('Nível 3 · 1.290 XP')).toBeVisible()
  })

  test('liberar de novo não duplica o recado', async ({ page }) => {
    const nuvem = await abrir(page)
    await escolherLiberar(page)
    await expect.poll(() => nuvem.tabela('ajustes_de_nivel').length).toBe(1)
    await menu(page).click()
    await expect(liberar(page)).toBeDisabled()
    await expect(liberar(page)).toContainText('Subida liberada')
    expect(nuvem.tabela('ajustes_de_nivel')).toHaveLength(1)
  })

  test('subida já liberada na ficha não oferece liberar de novo', async ({ page }) => {
    await abrir(page, { membros: [{ ...membroDnd, subida_liberada: true }] })
    await menu(page).click()
    await expect(liberar(page)).toBeDisabled()
  })

  test('falha ao reler o que está aguardando aparece na mesa', async ({ page }) => {
    await abrir(page)
    await expect(menu(page)).toBeVisible()
    await page.route('**/rest/v1/ajustes_de_nivel*', (rota) =>
      rota.request().method() === 'GET' ? rota.fulfill({ status: 500, json: { message: 'falhou' } }) : rota.fallback(),
    )
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(page.getByRole('alert').filter({ hasText: 'Não deu para conferir o que está aguardando' })).toBeVisible()
  })

  test('valor inválido não envia', async ({ page }) => {
    const nuvem = await abrir(page)
    await abrirXp(page)
    for (const v of ['0', '-5', '', '1.5', '1000001']) {
      await campo(page).fill(v)
      await darXp(page).click()
      await expect(page.getByRole('alert').filter({ hasText: 'inteiro' })).toBeVisible()
    }
    expect(nuvem.tabela('ajustes_de_nivel')).toHaveLength(0)
    await campo(page).fill('1000000')
    await darXp(page).click()
    await expect.poll(() => nuvem.tabela('ajustes_de_nivel').length).toBe(1)
  })

  test('falha ao enviar mostra mensagem própria', async ({ page }) => {
    const nuvem = await abrir(page)
    await expect(menu(page)).toBeVisible()
    // A ficha vinculada mudou no banco depois de a tela carregar: a política recusa o recado ("violates ...").
    nuvem.tabela('membros')[0].personagem_id = 'outra'
    await abrirXp(page)
    await campo(page).fill('10')
    await darXp(page).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível enviar o XP.' })).toBeVisible()
    await expect(page.getByText(/violates/)).toHaveCount(0)
    await expect(campo(page)).toHaveValue('10')
    await page.getByRole('button', { name: 'Fechar', exact: true }).click()
    await escolherLiberar(page)
    await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível liberar a subida.' })).toBeVisible()
    expect(nuvem.tabela('ajustes_de_nivel')).toHaveLength(0)
  })

  test('jogador não vê as ações', async ({ page }) => {
    await abrir(page, { mestre: false })
    await expect(page.getByText('Bia', { exact: true })).toBeVisible()
    await expect(menu(page)).toHaveCount(0)
  })

  test('campanha sem XP não mostra as ações', async ({ page }) => {
    await abrir(page, { xp: false })
    await menu(page).click()
    await expect(page.getByRole('menuitem', { name: /^Liberar editar magias/ })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: /^Dar XP/ })).toHaveCount(0)
  })

  test('membro sem ficha não mostra as ações', async ({ page }) => {
    await abrir(page, { membros: [{ ...membroDnd, personagem_id: null }] })
    await expect(page.getByText('Bia', { exact: true })).toBeVisible()
    await expect(menu(page)).toHaveCount(0)
  })

  test('ficha livre não mostra as ações', async ({ page }) => {
    await abrir(page, { membros: [{ ...membroDnd, sistema: 'livre' }] })
    await expect(page.getByText('Bia', { exact: true })).toBeVisible()
    await expect(menu(page)).toHaveCount(0)
  })
})
