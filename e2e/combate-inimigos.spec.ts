import { expect, test } from '@playwright/test'
import { personagemDoMestre } from './fichas'
import { EU, ligarNuvem, OUTRO, participante } from './nuvem-simulada'

test.describe('inimigos no combate', () => {
  test('o monstro leva a marca de inimigo; jogador, aliado e ficha escondida do mestre, não', async ({ page }) => {
    await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: OUTRO }],
      combates: [{}],
      participantes: [
        participante({ id: 'ana', nome: 'Ana', usuario: OUTRO, personagem_id: 'f-ana' }),
        participante({
          id: 'goblin',
          nome: 'Goblin 1',
          tipo: 'monstro',
          usuario: null,
          personagem_id: null,
          resumo: 'Monstro · Humanoide',
          pv: null,
          pv_max: null,
          ca: null,
        }),
        participante({
          id: 'lobo',
          nome: 'Lobo',
          tipo: 'monstro',
          usuario: null,
          personagem_id: null,
          resumo: 'Monstro · Fera',
          pv: null,
          pv_max: null,
          ca: null,
        }),
        participante({
          id: 'vilao',
          nome: 'Vilão',
          tipo: 'monstro',
          usuario: OUTRO,
          personagem_id: 'f-vilao',
          resumo: 'Personagem do mestre',
          pv: null,
          pv_max: null,
          ca: null,
        }),
      ],
    })
    await page.goto('#/c/c1/combate')
    const linhas = page.locator('li.combate__linha')
    await expect(linhas).toHaveCount(4)
    await expect(page.locator('li.combate__linha--inimigo')).toHaveCount(2)
    await expect(page.locator('li.combate__linha--inimigo', { hasText: 'Goblin 1' }).getByText('Inimigo', { exact: true })).toBeVisible()
    await expect(page.locator('li.combate__linha--inimigo', { hasText: 'Lobo' }).getByText('Inimigo', { exact: true })).toBeVisible()
    for (const nome of ['Ana', 'Vilão']) {
      const linha = linhas.filter({ hasText: nome })
      await expect(linha).not.toHaveClass(/combate__linha--inimigo/)
      await expect(linha.getByText('Inimigo', { exact: true })).toHaveCount(0)
    }
  })

  test('o mestre também vê a marca nos monstros dele', async ({ page }) => {
    await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: EU }],
      combates: [{}],
      participantes: [
        participante({
          id: 'orc',
          nome: 'Orc 1',
          tipo: 'monstro',
          usuario: null,
          personagem_id: null,
          resumo: 'Monstro · Humanoide',
          pv: null,
          pv_max: null,
          ca: null,
        }),
      ],
    })
    await page.goto('#/c/c1/combate')
    await expect(page.locator('li.combate__linha--inimigo').getByText('Inimigo', { exact: true })).toBeVisible()
  })
})

test('o nome do monstro (botão que abre a ficha dele) não tem sublinhado', async ({ page }) => {
  const nuvem = await ligarNuvem(page, {
    campanhas: [{ id: 'c1', mestre: EU }],
    combates: [{}],
    participantes: [
      participante({ id: 'abutre', nome: 'Abutre Gigante', tipo: 'monstro', usuario: null, personagem_id: null, pv: null, pv_max: null, ca: null }),
    ],
  })
  nuvem.tabela('segredos_do_combate').push({
    participante_id: 'abutre',
    pv: 25,
    pv_max: 25,
    pv_temp: 0,
    ca: 10,
    condicoes: [],
    monstro: personagemDoMestre('Abutre Gigante', 'inimigo', { tipo: 'Besta', ca: 10, pv: 25 }),
  })
  await page.goto('#/c/c1/combate')
  const nome = page.getByRole('button', { name: 'Abutre Gigante', exact: true })
  await expect(nome).toBeVisible()
  expect(await nome.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('none')
  // Continua sendo clicável: abre a ficha do monstro.
  await nome.click()
  await expect(page.getByRole('dialog')).toBeVisible()
})
