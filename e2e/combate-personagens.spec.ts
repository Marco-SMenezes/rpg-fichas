import { expect, test, type Page } from '@playwright/test'
import { guardarPersonagensDoMestre, personagemDoMestre } from './fichas'
import { EU, ligarNuvem, type NuvemSimulada } from './nuvem-simulada'

const PERSONAGENS = () => [
  personagemDoMestre('Orc Chefe', 'inimigo'),
  personagemDoMestre('Capitã Lia', 'aliado'),
  personagemDoMestre('Mercador Bram', 'npc'),
]

/** O mestre abre o combate (vazio) e a janela de monstros, na aba Meus personagens. */
async function abrirJanela(page: Page): Promise<NuvemSimulada> {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }], combates: [{}] })
  await guardarPersonagensDoMestre(page, PERSONAGENS())
  await page.goto('#/c/c1/combate')
  await page.getByRole('button', { name: 'Monstro', exact: true }).click()
  return nuvem
}

test.describe('Meus personagens no combate (etapa 1: inimigos)', () => {
  test('a janela do combate lista o inimigo e nunca o NPC (nem buscando pelo nome)', async ({ page }) => {
    await abrirJanela(page)
    const janela = page.getByRole('dialog')
    await expect(janela.getByRole('button', { name: /Meus personagens/ })).toBeVisible()
    await expect(janela.locator('li.bestiario__item', { hasText: 'Orc Chefe' })).toBeVisible()
    await expect(janela.locator('li.bestiario__item', { hasText: 'Mercador Bram' })).toHaveCount(0)
    await janela.getByLabel('Buscar').fill('Bram')
    await expect(janela.locator('li.bestiario__item')).toHaveCount(0)
  })

  test('o inimigo entra com a vida escondida da mesa e a marca vermelha', async ({ page }) => {
    const nuvem = await abrirJanela(page)
    const janela = page.getByRole('dialog')
    await janela.locator('li.bestiario__item', { hasText: 'Orc Chefe' }).getByRole('button', { name: 'Escolher' }).click()
    await janela.getByRole('button', { name: /Adicionar .*ao combate/ }).click()

    const linha = page.locator('li.combate__linha', { hasText: 'Orc Chefe' })
    await expect(linha.getByText('Inimigo', { exact: true })).toBeVisible()
    const linhas = nuvem.tabela('participantes').filter((x) => x.nome === 'Orc Chefe')
    expect(linhas).toHaveLength(1)
    expect(linhas[0]).toMatchObject({ tipo: 'monstro', pv: null, pv_max: null, personagem_id: null })
    expect(nuvem.tabela('segredos_do_combate')).toContainEqual(expect.objectContaining({ participante_id: linhas[0]!.id, pv: 12 }))
  })
})
