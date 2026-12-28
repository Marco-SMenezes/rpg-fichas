import { expect, test, type Page } from '@playwright/test'
import { EU, ligarNuvem, OUTRO, participante, type NuvemSimulada } from './nuvem-simulada'
import { personagemDoMestre } from './fichas'

const J3 = '00000000-0000-0000-0000-00000000000c'
const J5 = '00000000-0000-0000-0000-00000000000e'
const J4 = '00000000-0000-0000-0000-00000000000d'
const janela = (page: Page) => page.getByRole('dialog', { name: 'Encerrar o combate' })

const jogador = (id: string, usuario: string, personagem_id: string | null) =>
  participante({ id, nome: `Jogador ${id}`, usuario, personagem_id, iniciativa: 10 })
const goblin = (id: string, morto: boolean) =>
  participante({ id, nome: `Goblin ${id}`, tipo: 'monstro', usuario: null, personagem_id: null, pv: null, pv_max: null, ca: null, morto })

async function mesa(
  page: Page,
  opcoes: { xp: boolean; membrosOk?: boolean; mortos?: number; abrir?: boolean; extra?: boolean },
): Promise<NuvemSimulada> {
  const mortos = opcoes.mortos ?? 2
  const nuvem = await ligarNuvem(page, {
    campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU, xp_automatico: opcoes.xp }],
    membros: [
      { campanha_id: 'c1', usuario: OUTRO, personagem_id: 'f1' },
      { campanha_id: 'c1', usuario: J3, personagem_id: 'f2' },
      { campanha_id: 'c1', usuario: J4, personagem_id: opcoes.membrosOk === false ? 'outra' : 'f3' },
      ...(opcoes.extra ? [{ campanha_id: 'c1', usuario: J5, personagem_id: 'f5', apelido: 'Eva' }] : []),
    ],
    combates: [{}],
    participantes: [jogador('a', OUTRO, 'f1'), jogador('b', J3, 'f2'), jogador('c', J4, 'f3'), ...[1, 2, 3].map((n) => goblin(`g${n}`, n <= mortos))],
  })
  for (const n of [1, 2, 3]) {
    nuvem.tabela('segredos_do_combate').push({
      participante_id: `g${n}`,
      pv: n <= mortos ? 0 : 7,
      pv_max: 7,
      pv_temp: 0,
      ca: 15,
      condicoes: [],
      monstro: personagemDoMestre('Goblin', 'inimigo', { xp: 225 }),
    })
  }
  await page.goto('#/c/c1/combate')
  if (opcoes.abrir !== false) await page.getByRole('button', { name: 'Encerrar combate', exact: true }).click()
  return nuvem
}

test.describe('Encerrar o combate dando XP', () => {
  test('dar XP aos marcados', async ({ page }) => {
    const nuvem = await mesa(page, { xp: true })
    await expect(janela(page).getByLabel('XP total')).toHaveValue('450')
    await janela(page)
      .getByRole('checkbox', { name: /Jogador c/ })
      .uncheck()
    await expect(janela(page).getByText('225 XP', { exact: false }).first()).toBeVisible()
    await janela(page).getByRole('button', { name: 'Encerrar e dar XP', exact: true }).click()
    await expect.poll(() => nuvem.tabela('combates').length, { timeout: 5000 }).toBe(0)
    expect(nuvem.tabela('ajustes_de_nivel')).toMatchObject([
      { usuario: OUTRO, personagem_id: 'f1', xp: 225 },
      { usuario: J3, personagem_id: 'f2', xp: 225 },
    ])
  })

  test('XP chega mesmo depois do combate acabar', async ({ page }) => {
    const nuvem = await mesa(page, { xp: true })
    await janela(page).getByRole('button', { name: 'Encerrar e dar XP', exact: true }).click()
    await expect.poll(() => nuvem.tabela('combates').length, { timeout: 5000 }).toBe(0)
    expect(nuvem.tabela('ajustes_de_nivel')).toHaveLength(3)
    expect(nuvem.tabela('ajustes_de_nivel').every((r) => r.xp === 150 && r.aplicado === false)).toBe(true)
  })

  test('falha ao enviar não encerra o combate e mostra a mensagem própria', async ({ page }) => {
    const nuvem = await mesa(page, { xp: true, membrosOk: false })
    await janela(page).getByRole('button', { name: 'Encerrar e dar XP', exact: true }).click()
    await expect(janela(page).getByText('Não foi possível enviar o XP a Jogador c.')).toBeVisible()
    expect(nuvem.tabela('combates')).toHaveLength(1)
    // Dois já receberam: valor e marcas ficam travados para ninguém receber diferente.
    expect(nuvem.tabela('ajustes_de_nivel')).toHaveLength(2)
    await expect(janela(page).getByLabel('XP total')).toBeDisabled()
    await expect(janela(page).getByRole('checkbox', { name: /Jogador a/ })).toBeDisabled()
  })

  test('outro membro da mesa com ficha aparece desmarcado e recebe se o mestre marcar', async ({ page }) => {
    const nuvem = await mesa(page, { xp: true, extra: true })
    const eva = janela(page).getByRole('checkbox', { name: /Eva/ })
    await expect(eva).not.toBeChecked()
    await eva.check()
    await janela(page)
      .getByRole('checkbox', { name: /Jogador c/ })
      .uncheck()
    await janela(page).getByRole('button', { name: 'Encerrar e dar XP', exact: true }).click()
    await expect.poll(() => nuvem.tabela('combates').length, { timeout: 5000 }).toBe(0)
    expect(nuvem.tabela('ajustes_de_nivel').map((r) => [r.usuario, r.xp])).toEqual([
      [OUTRO, 150],
      [J3, 150],
      [J5, 150],
    ])
  })

  test('campanha sem XP mantém o diálogo antigo', async ({ page }) => {
    const nuvem = await mesa(page, { xp: false })
    await expect(janela(page).getByRole('button', { name: 'Encerrar e dar XP' })).toHaveCount(0)
    await janela(page).getByRole('button', { name: 'Encerrar', exact: true }).click()
    await expect.poll(() => nuvem.tabela('combates').length, { timeout: 5000 }).toBe(0)
    expect(nuvem.tabela('ajustes_de_nivel')).toHaveLength(0)
  })

  test('sem marcados o botão de dar XP fica desabilitado, mas dá para encerrar sem XP', async ({ page }) => {
    const nuvem = await mesa(page, { xp: true })
    for (const n of ['a', 'b', 'c'])
      await janela(page)
        .getByRole('checkbox', { name: new RegExp(`Jogador ${n}`) })
        .uncheck()
    await expect(janela(page).getByRole('button', { name: 'Encerrar e dar XP', exact: true })).toBeDisabled()
    await janela(page).getByRole('button', { name: 'Encerrar sem XP', exact: true }).click()
    await expect.poll(() => nuvem.tabela('combates').length, { timeout: 5000 }).toBe(0)
    expect(nuvem.tabela('ajustes_de_nivel')).toHaveLength(0)
  })

  test('sem monstro derrotado o diálogo antigo continua', async ({ page }) => {
    await mesa(page, { xp: true, mortos: 0 })
    await expect(janela(page).getByRole('button', { name: 'Encerrar e dar XP' })).toHaveCount(0)
    await expect(janela(page).getByRole('button', { name: 'Encerrar', exact: true })).toBeVisible()
  })

  test('monstro que morre antes de abrir o diálogo entra no total', async ({ page }) => {
    const nuvem = await mesa(page, { xp: true, mortos: 1, abrir: false })
    await expect(page.getByRole('button', { name: 'Encerrar combate', exact: true })).toBeVisible()
    // O segundo goblin cai (o gatilho do banco marca a linha) com a tela já aberta.
    nuvem.tabela('participantes').find((p) => p.id === 'g2')!.morto = true
    nuvem.tabela('segredos_do_combate').find((x) => x.participante_id === 'g2')!.pv = 0
    // Passar o turno faz a tela reler o combate, sem fechar nem recarregar a página.
    await page.getByRole('button', { name: /Próximo turno/ }).click()
    await expect(page.locator('li.combate__linha--morto')).toHaveCount(2)
    await page.getByRole('button', { name: 'Encerrar combate', exact: true }).click()
    await expect(janela(page).getByLabel('XP total')).toHaveValue('450')
  })
  test('as caixas de marcar têm o tamanho normal', async ({ page }) => {
    await mesa(page, { xp: true, mortos: 3 })
    expect((await janela(page).getByRole('checkbox').first().boundingBox())!.width).toBeLessThanOrEqual(32)
  })
})
