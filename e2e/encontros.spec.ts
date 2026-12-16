import { expect, test, type Page } from '@playwright/test'
import { guardarPersonagensDoMestre, guerreiro, personagemDoMestre } from './fichas'
import { EU, ligarNuvem } from './nuvem-simulada'

const jogador = (n: number) => `00000000-0000-0000-0000-0000000001${n}0`
const MEMBROS = [1, 2, 3, 4, 5].map((n) => ({
  campanha_id: 'c1',
  usuario: jogador(n),
  apelido: ['Kael', 'Lia', 'Thorin', 'Mira', 'Bruno'][n - 1],
  personagem_id: `f${n}`,
  nivel: n === 5 ? 2 : 3,
}))
const janela = (page: Page) => page.getByRole('dialog', { name: 'Encontros' })

async function abrir(page: Page) {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }], combates: [{}], membros: MEMBROS })
  await guardarPersonagensDoMestre(page, [
    personagemDoMestre('Goblin Teste', 'inimigo', { nd: '1/4', xp: 50 }),
    personagemDoMestre('Bugbear Teste', 'inimigo', { nd: '1', xp: 200 }),
  ])
  await page.goto('#/c/c1/combate')
  await page.getByRole('button', { name: 'Encontros', exact: true }).click()
  return nuvem
}

async function adicionar(page: Page, nome: string) {
  await page.getByRole('dialog').getByRole('button', { name: 'Monstro', exact: true }).click()
  await page.getByRole('dialog').locator('li.bestiario__item', { hasText: nome }).getByRole('button', { name: 'Escolher' }).click()
}

test.describe('montador de encontros', () => {
  test('monta, mostra a dificuldade pelos presentes e salva', async ({ page }) => {
    const nuvem = await abrir(page)
    await expect(page.getByText('Nenhum encontro salvo.')).toBeVisible()
    await page.getByRole('button', { name: 'Novo encontro' }).click()
    // Bruno (nível 2) vem marcado; tiro da sessão para ficar com 4 jogadores de nível 3.
    await page.getByRole('button', { name: /Bruno/ }).click()
    await adicionar(page, 'Goblin Teste')
    await page.getByRole('button', { name: 'Mais Goblin Teste' }).click()
    await page.getByRole('button', { name: 'Mais Goblin Teste' }).click()
    await adicionar(page, 'Bugbear Teste')
    const medidor = page.getByRole('region', { name: 'Dificuldade' })
    await expect(medidor).toContainText('Médio')
    await expect(medidor).toContainText('700 XP ajustado para 4 jogadores')
    await expect(medidor).toContainText('XP base 350 × 2 = 700')
    await expect(medidor).toContainText('Cada jogador ganha 87 XP')
    await page.getByLabel('Nome').fill('Emboscada na estrada')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await expect(janela(page).getByRole('heading', { name: 'Emboscada na estrada' })).toBeVisible()
    await expect(janela(page)).toContainText('Goblin Teste × 3, Bugbear Teste × 1')
    expect(nuvem.tabela('encontros')).toHaveLength(1)
    expect(nuvem.tabela('encontros')[0]).toMatchObject({ campanha_id: 'c1', nome: 'Emboscada na estrada' })
  })

  test('tirar um jogador muda a dificuldade; o encontro salvo reabre como foi gravado', async ({ page }) => {
    await abrir(page)
    await page.getByRole('button', { name: 'Novo encontro' }).click()
    await adicionar(page, 'Bugbear Teste')
    const medidor = page.getByRole('region', { name: 'Dificuldade' })
    await expect(medidor).toContainText('para 5 jogadores')
    for (const n of ['Kael', 'Lia', 'Thorin']) await page.getByRole('button', { name: new RegExp(n) }).click()
    await expect(medidor).toContainText('para 2 jogadores')
    await page.getByRole('button', { name: 'Salvar' }).click()
    await janela(page).getByRole('button', { name: /Editar/ }).click()
    await expect(page.getByRole('button', { name: /Kael/ })).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('button', { name: /Mira/ })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Remover Bugbear Teste' }).click()
    await expect(medidor).toContainText('Trivial')
    await page.getByRole('button', { name: 'Apagar' }).click()
    await expect(page.getByText('Nenhum encontro salvo.')).toBeVisible()
  })

  test('levar ao combate: só os presentes entram, com os monstros numerados e a iniciativa deles rolada', async ({ page }) => {
    const nuvem = await abrir(page)
    for (const m of MEMBROS) nuvem.tabela('personagens').push({ id: m.personagem_id, dados: { ...guerreiro(3), id: m.personagem_id, nome: m.apelido }, excluido: false })
    await page.getByRole('button', { name: 'Novo encontro' }).click()
    await page.getByRole('button', { name: /Bruno/ }).click()
    await page.getByRole('button', { name: /Kael/ }).click()
    await adicionar(page, 'Goblin Teste')
    await page.getByRole('button', { name: 'Mais Goblin Teste' }).click()
    await page.getByRole('button', { name: 'Levar ao combate' }).click()
    await expect(page.getByRole('dialog', { name: 'Levar ao combate' })).toContainText('2 monstros')
    await expect(page.getByRole('dialog', { name: 'Levar ao combate' })).toContainText('Lia, Thorin, Mira')
    await page.getByRole('button', { name: 'Começar combate' }).click()
    const linhas = page.locator('li.combate__linha')
    await expect(linhas).toHaveCount(5)
    await expect(linhas.filter({ hasText: 'Goblin Teste 1' })).toHaveCount(1)
    await expect(linhas.filter({ hasText: 'Goblin Teste 2' })).toHaveCount(1)
    await expect(linhas.filter({ hasText: 'Kael' })).toHaveCount(0)
    await expect(linhas.filter({ hasText: 'Bruno' })).toHaveCount(0)
    await expect(linhas.filter({ hasText: 'Lia' })).toHaveCount(1)
    const monstros = nuvem.tabela('participantes').filter((x) => x.tipo === 'monstro')
    expect(monstros).toHaveLength(2)
    expect(monstros.every((x) => typeof x.iniciativa === 'number')).toBe(true)
  })

  test('sem combate iniciado o montador já está lá e levar ao combate abre o combate', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }], membros: MEMBROS })
    for (const m of MEMBROS) nuvem.tabela('personagens').push({ id: m.personagem_id, dados: { ...guerreiro(3), id: m.personagem_id, nome: m.apelido }, excluido: false })
    await guardarPersonagensDoMestre(page, [personagemDoMestre('Goblin Teste', 'inimigo', { nd: '1/4', xp: 50 })])
    await page.goto('#/c/c1/combate')
    await expect(page.getByText('Nenhum combate agora.')).toBeVisible()
    await page.getByRole('button', { name: 'Encontros', exact: true }).click()
    await page.getByRole('button', { name: 'Novo encontro' }).click()
    await adicionar(page, 'Goblin Teste')
    await page.getByRole('button', { name: 'Levar ao combate' }).click()
    await page.getByRole('button', { name: 'Começar combate' }).click()
    await expect(page.locator('li.combate__linha')).toHaveCount(6)
    expect(nuvem.tabela('combates')).toHaveLength(1)
  })

  test('sem jogadores com ficha o monstro gigante não vira "trivial": a barra avisa que faltam presentes', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }], combates: [{}] })
    await guardarPersonagensDoMestre(page, [personagemDoMestre('Tarrasque Teste', 'inimigo', { nd: '30', xp: 155000 })])
    await page.goto('#/c/c1/combate')
    await page.getByRole('button', { name: 'Encontros', exact: true }).click()
    await page.getByRole('button', { name: 'Novo encontro' }).click()
    await adicionar(page, 'Tarrasque Teste')
    const medidor = page.getByRole('region', { name: 'Dificuldade' })
    await expect(medidor).toContainText('Sem jogadores')
    await expect(medidor).toContainText('155.000 XP ajustado')
    await expect(medidor).not.toContainText('Trivial')
  })

  test('aliado do Elenco entra como aliado: não conta no XP nem na dificuldade e aparece separado ao levar', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }], combates: [{}], membros: MEMBROS })
    await guardarPersonagensDoMestre(page, [
      personagemDoMestre('Bugbear Teste', 'inimigo', { nd: '1', xp: 200 }),
      personagemDoMestre('Capitã Lia', 'aliado', { nd: '3', xp: 700 }),
    ])
    await page.goto('#/c/c1/combate')
    await page.getByRole('button', { name: 'Encontros', exact: true }).click()
    await page.getByRole('button', { name: 'Novo encontro' }).click()
    await adicionar(page, 'Bugbear Teste')
    await adicionar(page, 'Capitã Lia')
    const medidor = page.getByRole('region', { name: 'Dificuldade' })
    await expect(medidor).toContainText('XP base 200 × 1 = 200')
    await expect(page.getByRole('region', { name: 'Monstros' })).toContainText('Aliado · não conta na dificuldade')
    await page.getByRole('button', { name: 'Levar ao combate' }).click()
    const confirma = page.getByRole('dialog', { name: 'Levar ao combate' })
    await expect(confirma).toContainText('1 monstro')
    await expect(confirma).toContainText('1 aliado')
  })
})
