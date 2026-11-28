import { expect, test } from '@playwright/test'
import { EU, ligarNuvem, OUTRO, participante } from './nuvem-simulada'

const goblin = (dados = {}) =>
  participante({ id: 'goblin', nome: 'Goblin 1', tipo: 'monstro', usuario: null, personagem_id: null, pv: null, pv_max: null, ca: null, ...dados })

test.describe('monstro morto no combate', () => {
  test('o mestre zera a vida: a linha diz "Morto", fica desativada e o mestre traz de volta', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [{}], participantes: [goblin()] })
    nuvem.tabela('segredos_do_combate').push({ participante_id: 'goblin', pv: 1, pv_max: 7, pv_temp: 0, ca: 15, condicoes: [], monstro: {} })
    await page.goto('#/c/c1/combate')
    const linha = page.locator('li.combate__linha', { hasText: 'Goblin 1' })
    await linha.getByRole('button', { name: 'Tirar 1 PV de Goblin 1' }).click()

    await expect(linha).toHaveClass(/combate__linha--morto/)
    await expect(linha.getByText('Morto', { exact: true })).toBeVisible()
    await expect(linha.getByRole('button', { name: 'Tirar 1 PV de Goblin 1' })).toHaveCount(0)
    await expect(linha.getByRole('button', { name: 'Condições de Goblin 1' })).toHaveCount(0)
    await expect.poll(() => nuvem.tabela('participantes')[0]!.morto, { timeout: 5000 }).toBe(true)

    await linha.getByRole('button', { name: 'Trazer de volta' }).click()
    await expect(linha).not.toHaveClass(/combate__linha--morto/)
    await expect(linha.getByText('Morto', { exact: true })).toHaveCount(0)
    await expect.poll(() => nuvem.tabela('segredos_do_combate')[0]!.pv, { timeout: 5000 }).toBe(1)
    await expect.poll(() => nuvem.tabela('participantes')[0]!.morto, { timeout: 5000 }).toBe(false)
  })

  test('a mesa vê "Morto" sem ver a vida, e o jogador não traz o monstro de volta', async ({ page }) => {
    await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: OUTRO }],
      combates: [{}],
      participantes: [goblin({ morto: true }), goblin({ id: 'goblin2', nome: 'Goblin 2' })],
    })
    await page.goto('#/c/c1/combate')
    const morto = page.locator('li.combate__linha', { hasText: 'Goblin 1' })
    await expect(morto).toHaveClass(/combate__linha--morto/)
    await expect(morto.getByText('Morto', { exact: true })).toBeVisible()
    await expect(morto.getByRole('button', { name: 'Trazer de volta' })).toHaveCount(0)
    const vivo = page.locator('li.combate__linha', { hasText: 'Goblin 2' })
    await expect(vivo).not.toHaveClass(/combate__linha--morto/)
    await expect(vivo.getByText('Morto', { exact: true })).toHaveCount(0)
  })
})
