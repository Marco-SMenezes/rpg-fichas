import { expect, test, type Page } from '@playwright/test'
import { guardarPersonagensDoMestre, personagemDoMestre } from './fichas'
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
})
