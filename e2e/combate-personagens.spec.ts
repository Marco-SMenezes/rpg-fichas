import { expect, test, type Page } from '@playwright/test'
import { guardarPersonagensDoMestre, personagemDoMestre } from './fichas'
import { EU, ligarNuvem, OUTRO, participante, type NuvemSimulada } from './nuvem-simulada'
import { acrescentar } from './menus'

const PERSONAGENS = () => [
  personagemDoMestre('Orc Chefe', 'inimigo'),
  personagemDoMestre('Capitã Lia', 'aliado'),
  personagemDoMestre('Mercador Bram', 'npc'),
]
const janela = (page: Page) => page.getByRole('dialog')

/** O mestre abre o combate (vazio) e a janela de monstros, na aba Meus personagens. */
async function abrirJanela(page: Page): Promise<NuvemSimulada> {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }], combates: [{}] })
  await guardarPersonagensDoMestre(page, PERSONAGENS())
  await page.goto('#/c/c1/combate')
  await acrescentar(page, 'Monstro')
  return nuvem
}

/** Escolhe um personagem na janela e o põe no combate (com a quantidade pedida). */
async function adicionar(page: Page, nome: string, quantidade = 1) {
  await janela(page).locator('li.bestiario__item', { hasText: nome }).getByRole('button', { name: 'Escolher' }).click()
  if (quantidade > 1) await janela(page).getByLabel('Quantidade').fill(String(quantidade))
  await janela(page)
    .getByRole('button', { name: /Adicionar .*ao combate/ })
    .click()
}

/** Um aliado criatura já no combate (linha de jogador sem ficha e sem dono, com o bloco no segredo). */
const aliadoPronto = (dados = {}) =>
  participante({
    id: 'lia',
    nome: 'Capitã Lia',
    usuario: null,
    personagem_id: null,
    pv: 12,
    pv_max: 12,
    ca: 14,
    morte_sucessos: null,
    morte_falhas: null,
    ...dados,
  })

test.describe('Meus personagens no combate', () => {
  test('a janela lista inimigo e aliado, e nunca o NPC (nem buscando pelo nome)', async ({ page }) => {
    await abrirJanela(page)
    await expect(janela(page).locator('li.bestiario__item', { hasText: 'Orc Chefe' })).toBeVisible()
    await expect(janela(page).locator('li.bestiario__item', { hasText: 'Capitã Lia' })).toBeVisible()
    await expect(janela(page).locator('li.bestiario__item', { hasText: 'Mercador Bram' })).toHaveCount(0)
    await janela(page).getByLabel('Buscar').fill('Bram')
    await expect(janela(page).locator('li.bestiario__item')).toHaveCount(0)
  })

  test('o inimigo entra com a vida escondida da mesa e a marca vermelha', async ({ page }) => {
    const nuvem = await abrirJanela(page)
    await adicionar(page, 'Orc Chefe')
    await expect(page.locator('li.combate__linha', { hasText: 'Orc Chefe' }).getByText('Inimigo', { exact: true })).toBeVisible()
    const linhas = nuvem.tabela('participantes').filter((x) => x.nome === 'Orc Chefe')
    expect(linhas).toHaveLength(1)
    expect(linhas[0]).toMatchObject({ tipo: 'monstro', pv: null, pv_max: null, personagem_id: null })
    expect(nuvem.tabela('segredos_do_combate')).toContainEqual(expect.objectContaining({ participante_id: linhas[0]!.id, pv: 12 }))
  })

  test('o aliado entra com a vida visível, a marca verde e o bloco só no segredo', async ({ page }) => {
    const nuvem = await abrirJanela(page)
    await adicionar(page, 'Capitã Lia')
    const linha = page.locator('li.combate__linha', { hasText: 'Capitã Lia' })
    await expect(linha.locator('.etiqueta--aliado')).toHaveText('Aliado')
    await expect(linha).not.toHaveClass(/combate__linha--inimigo/)
    const lia = nuvem.tabela('participantes').find((x) => x.nome === 'Capitã Lia')!
    expect(lia).toMatchObject({ tipo: 'jogador', personagem_id: null, usuario: null, pv: 12, pv_max: 12, ca: 14, resumo: 'Aliado · Humanoide' })
    expect(nuvem.tabela('segredos_do_combate').find((x) => x.participante_id === lia.id)?.monstro).toMatchObject({ nome: 'Capitã Lia' })
  })

  test('aliado com quantidade 3 vira três linhas numeradas', async ({ page }) => {
    const nuvem = await abrirJanela(page)
    await adicionar(page, 'Capitã Lia', 3)
    await expect(page.locator('li.combate__linha')).toHaveCount(3)
    expect(nuvem.tabela('participantes').map((x) => x.nome)).toEqual(['Capitã Lia 1', 'Capitã Lia 2', 'Capitã Lia 3'])
  })

  test('o mestre mexe na vida do aliado direto na linha, sem pedir ajuste a ninguém', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}], participantes: [aliadoPronto()] })
    await page.goto('#/c/c1/combate')
    await page.getByRole('button', { name: 'Tirar 1 PV de Capitã Lia' }).click()
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv).toBe(11)
    await page.getByRole('button', { name: 'Dar 1 PV a Capitã Lia' }).click()
    await expect.poll(() => nuvem.tabela('participantes')[0]!.pv).toBe(12)
    expect(nuvem.tabela('ajustes_de_vida')).toHaveLength(0)
  })

  test('a condição do aliado vai direto para a linha e não promete ficha de jogador', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}], participantes: [aliadoPronto()] })
    await page.goto('#/c/c1/combate')
    await page.getByRole('button', { name: 'Condições de Capitã Lia' }).click()
    await expect(janela(page)).not.toContainText('ficha do jogador')
    await janela(page).getByLabel('Envenenado').click()
    await expect.poll(() => nuvem.tabela('participantes')[0]!.condicoes).toEqual(['Envenenado'])
    expect(nuvem.tabela('ajustes_de_vida')).toHaveLength(0)
  })

  test('aliado a 0 PV: o mestre marca os testes contra a morte na linha, e três falhas deixam trazer de volta', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}], participantes: [aliadoPronto({ pv: 0 })] })
    await page.goto('#/c/c1/combate')
    const linha = page.locator('li.combate__linha', { hasText: 'Capitã Lia' })
    await expect(linha).toHaveClass(/combate__linha--caido/)
    await expect(linha.locator('.combate__morte')).toContainText('Morrendo')
    await expect(linha.getByRole('button', { name: 'Teste contra a morte' })).toBeVisible()
    await linha.getByRole('button', { name: 'Falhas de Capitã Lia: 2' }).click()
    await expect.poll(() => nuvem.tabela('participantes')[0]!.morte_falhas).toBe(2)
    await expect(page.getByRole('button', { name: 'Trazer de volta' })).toHaveCount(0)
    await linha.getByRole('button', { name: 'Falhas de Capitã Lia: 3' }).click()
    await expect(linha).toHaveClass(/combate__linha--morto/)
    await page.getByRole('button', { name: 'Trazer de volta' }).click()
    await expect.poll(() => nuvem.tabela('participantes')[0]).toMatchObject({ pv: 1, morte_falhas: 0, morte_sucessos: 0 })
    expect(nuvem.tabela('ajustes_de_vida')).toHaveLength(0)
  })

  test('aliado a 0 PV: três sucessos o levantam com 1 PV; curar zera as marcas', async ({ page }) => {
    const nuvem = await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: EU }],
      combates: [{}],
      participantes: [aliadoPronto({ pv: 0, morte_sucessos: 2, morte_falhas: 1 })],
    })
    await page.goto('#/c/c1/combate')
    const linha = page.locator('li.combate__linha', { hasText: 'Capitã Lia' })
    await linha.getByRole('button', { name: 'Sucessos de Capitã Lia: 3' }).click()
    await expect.poll(() => nuvem.tabela('participantes')[0]).toMatchObject({ pv: 1, morte_sucessos: 0, morte_falhas: 0 })
    await expect(linha.locator('.combate__morte')).toHaveCount(0)
  })

  test('outra pessoa da mesa (não o mestre) marca os testes do aliado e da ficha de outra jogadora', async ({ page }) => {
    const nuvem = await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: OUTRO }],
      combates: [{}],
      participantes: [
        aliadoPronto({ pv: 0 }),
        participante({ id: 'bruna', nome: 'Bruna', personagem_id: 'pj-bruna', usuario: OUTRO, pv: 0, pv_max: 12, morte_sucessos: 0, morte_falhas: 0 }),
      ],
    })
    await page.goto('#/c/c1/combate')
    const lia = page.locator('li.combate__linha', { hasText: 'Capitã Lia' })
    await lia.getByRole('button', { name: 'Falhas de Capitã Lia: 2' }).click()
    await expect.poll(() => nuvem.tabela('participantes').find((x) => x.id === 'lia')!.morte_falhas).toBe(2)
    expect(nuvem.tabela('ajustes_de_vida')).toHaveLength(0)
    const bruna = page.locator('li.combate__linha', { hasText: 'Bruna' })
    await bruna.getByRole('button', { name: 'Sucessos de Bruna: 1' }).click()
    await expect.poll(() => nuvem.tabela('participantes').find((x) => x.id === 'bruna')!.morte_sucessos).toBe(1)
    expect(nuvem.tabela('ajustes_de_vida')).toContainEqual(expect.objectContaining({ participante_id: 'bruna', morte_sucessos: 1, morte_falhas: 0 }))
  })

  test('aliado a 0 PV: dá para tirar do combate', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}], participantes: [aliadoPronto({ pv: 0 })] })
    await page.goto('#/c/c1/combate')
    const linha = page.locator('li.combate__linha', { hasText: 'Capitã Lia' })
    await linha.getByRole('button', { name: 'Tirar Capitã Lia do combate' }).click()
    await janela(page).getByRole('button', { name: 'Tirar', exact: true }).click()
    await expect(page.locator('li.combate__linha')).toHaveCount(0)
    expect(nuvem.tabela('participantes')).toHaveLength(0)
  })

  test('Iniciativa das criaturas rola para inimigos e aliados sem iniciativa', async ({ page }) => {
    const nuvem = await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: EU }],
      combates: [{}],
      participantes: [
        aliadoPronto({ iniciativa: null }),
        participante({
          id: 'orc',
          nome: 'Orc 1',
          tipo: 'monstro',
          usuario: null,
          personagem_id: null,
          pv: null,
          pv_max: null,
          ca: null,
          iniciativa: null,
        }),
        participante({ id: 'ana', nome: 'Ana', usuario: OUTRO, personagem_id: 'f-ana', iniciativa: null }),
      ],
    })
    await page.goto('#/c/c1/combate')
    await page.getByRole('button', { name: 'Iniciativa das criaturas' }).click()
    await expect
      .poll(() =>
        nuvem
          .tabela('participantes')
          .filter((x) => x.iniciativa !== null)
          .map((x) => x.id)
          .sort(),
      )
      .toEqual(['lia', 'orc'])
    // A jogadora rola a própria iniciativa: o mestre não rola por ela.
    expect(nuvem.tabela('participantes').find((x) => x.id === 'ana')!.iniciativa).toBeNull()
  })

  test('uma pessoa que não é o mestre vê a vida do aliado e não tem botões para mexer', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: OUTRO }], combates: [{}], participantes: [aliadoPronto({ pv: 9 })] })
    await page.goto('#/c/c1/combate')
    const linha = page.locator('li.combate__linha', { hasText: 'Capitã Lia' })
    await expect(linha).toContainText('9/12')
    await expect(linha.locator('.etiqueta--aliado')).toHaveText('Aliado')
    await expect(linha.getByRole('button', { name: /Tirar 1 PV|Dar 1 PV|Condições de|Tirar Capitã Lia/ })).toHaveCount(0)
  })

  test('trocar o papel depois não muda a linha que já está em andamento', async ({ page }) => {
    const nuvem = await abrirJanela(page)
    await adicionar(page, 'Orc Chefe')
    await expect(page.locator('li.combate__linha', { hasText: 'Orc Chefe' })).toBeVisible()
    // O mestre muda o papel no bestiário (navegação na mesma página: o combate segue como estava).
    await page.goto('#/meus-personagens')
    await page.locator('li.bestiario__item', { hasText: 'Orc Chefe' }).getByRole('link', { name: 'Editar' }).click()
    await page.getByRole('group', { name: 'Papel' }).getByRole('button', { name: 'Aliado' }).click()
    await page.goto('#/c/c1/combate')
    const linha = page.locator('li.combate__linha', { hasText: 'Orc Chefe' })
    await expect(linha.getByText('Inimigo', { exact: true })).toBeVisible()
    expect(nuvem.tabela('participantes').find((x) => x.nome === 'Orc Chefe')).toMatchObject({ tipo: 'monstro', pv: null })
  })
})

test('o fluxo antigo de fichas completas saiu: a barra do mestre não tem mais "Meus personagens"', async ({ page }) => {
  await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}] })
  await page.goto('#/c/c1/combate')
  await page.getByRole('button', { name: 'Acrescentar ao combate', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'Jogadores da mesa' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Monstro', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Elenco' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /como aliado|escondido/i })).toHaveCount(0)
})
