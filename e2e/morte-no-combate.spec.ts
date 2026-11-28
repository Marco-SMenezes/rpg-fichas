import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { EU, ligarNuvem, OUTRO, participante, type NuvemSimulada } from './nuvem-simulada'

const TERCEIRO = '00000000-0000-0000-0000-00000000000c'

/** Guerreiro morto (0 PV e três falhas). */
function morto() {
  const f = guerreiro(1)
  f.estado = { ...f.estado, pvAtual: 0, morte: { sucessos: 0, falhas: 3 } }
  return f
}

const aba = (page: Page, nome: string) => page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: nome })

test.describe('a ficha de quem morreu não trava', () => {
  test('mesmo com a pessoa num combate, a ficha segue editável', async ({ page }) => {
    const f = morto()
    await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: OUTRO }],
      combates: [{}],
      participantes: [{ personagem_id: f.id, pv: 0, morte_falhas: 3 }],
    })
    await guardarFichas(page, [f])
    await page.goto(`#/p/${f.id}`)
    await aba(page, 'Geral').click()
    await expect(page.getByRole('region', { name: 'Testes contra a morte' })).toBeVisible()
    await expect(page.locator('fieldset.somente-leitura')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Falhas: 2' })).toBeEnabled()
    await expect(page.getByRole('button', { name: 'Descansar', exact: true })).toBeVisible()
  })
})

test.describe('trazer de volta', () => {
  /** Monta o combate: a linha da Bruna (morta) e a da Ana (viva). `mestre` e `donaDaBruna` dizem quem é quem. */
  async function abrirCombate(page: Page, mestre: string, donaDaBruna: string, f = morto()): Promise<NuvemSimulada> {
    const nuvem = await ligarNuvem(page, {
      campanhas: [{ id: 'c1', nome: 'Mesa', mestre }],
      combates: [{}],
      participantes: [
        participante({ id: 'bruna', personagem_id: f.id, usuario: donaDaBruna, pv: 0, pv_max: 12, morte_falhas: 3 }),
        participante({ id: 'ana', nome: 'Ana', personagem_id: 'outra', usuario: OUTRO, pv: 9 }),
      ],
    })
    await guardarFichas(page, [f])
    await page.goto('#/c/c1/combate')
    return nuvem
  }
  const linhaMorta = (page: Page) => page.locator('li.combate__linha--morto')
  const botao = (page: Page) => page.getByRole('button', { name: 'Trazer de volta' })

  test('o mestre vê o botão e, ao apertar, a linha volta com 1 PV e fica um ajuste para a ficha da dona', async ({ page }) => {
    const nuvem = await abrirCombate(page, EU, OUTRO)
    await expect(linhaMorta(page)).toHaveCount(1)
    await expect(botao(page)).toHaveCount(1)
    await botao(page).click()
    await expect(linhaMorta(page)).toHaveCount(0)
    expect(nuvem.tabela('participantes').find((x) => x.id === 'bruna')).toMatchObject({ pv: 1, morte_falhas: 0 })
    expect(nuvem.tabela('ajustes_de_vida')).toContainEqual(expect.objectContaining({ participante_id: 'bruna', delta: 1 }))
  })

  test('a própria dona também vê o botão e a ficha dela volta na hora', async ({ page }) => {
    const f = morto()
    await abrirCombate(page, OUTRO, EU, f)
    await expect(linhaMorta(page)).toHaveCount(1)
    await botao(page).click()
    await expect(linhaMorta(page)).toHaveCount(0)
    const salvas = await page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1') ?? '[]'))
    expect(salvas.find((p: { id: string }) => p.id === f.id).estado).toMatchObject({ pvAtual: 1, morte: { sucessos: 0, falhas: 0 } })
  })

  test('outra pessoa da mesa (nem a dona, nem o mestre) também vê o botão e traz de volta pela mesa', async ({ page }) => {
    const nuvem = await abrirCombate(page, TERCEIRO, OUTRO)
    await expect(linhaMorta(page)).toHaveCount(1)
    await botao(page).click()
    await expect(linhaMorta(page)).toHaveCount(0)
    expect(nuvem.tabela('participantes').find((x) => x.id === 'bruna')).toMatchObject({ pv: 1, morte_falhas: 0 })
    expect(nuvem.tabela('ajustes_de_vida')).toContainEqual(expect.objectContaining({ participante_id: 'bruna', delta: 1 }))
  })

  test('só quem morreu tem o botão: quem está vivo ou só morrendo, não', async ({ page }) => {
    await ligarNuvem(page, {
      campanhas: [{ id: 'c1', mestre: EU }],
      combates: [{}],
      participantes: [
        participante({ id: 'viva', nome: 'Viva', pv: 9, usuario: OUTRO }),
        participante({ id: 'morrendo', nome: 'Morrendo', pv: 0, morte_falhas: 2, usuario: OUTRO }),
      ],
    })
    await page.goto('#/c/c1/combate')
    await expect(page.getByText('Morrendo').first()).toBeVisible()
    await expect(botao(page)).toHaveCount(0)
    await expect(linhaMorta(page)).toHaveCount(0)
  })

  test('a dona segue podendo mexer na própria linha: marcas, vida e condições não ficam travadas', async ({ page }) => {
    await abrirCombate(page, OUTRO, EU)
    const linha = linhaMorta(page)
    await expect(linha.getByRole('button', { name: /Falhas de Bruna: 2/ })).toBeEnabled()
    await expect(linha.getByRole('button', { name: /Dar 1 PV a Bruna/ })).toBeEnabled()
    await expect(linha.getByRole('button', { name: /Condições de Bruna/ })).toBeEnabled()
  })
})

test('o ajuste do mestre chega à ficha mesmo com ela aberta fora do combate', async ({ page }) => {
  const f = morto()
  const nuvem = await ligarNuvem(page, {
    campanhas: [{ id: 'c1', mestre: OUTRO }],
    combates: [{}],
    participantes: [participante({ id: 'bruna', personagem_id: f.id, usuario: EU, pv: 0, morte_falhas: 3 })],
  })
  await guardarFichas(page, [f])
  await page.goto(`#/p/${f.id}`)
  await aba(page, 'Geral').click()
  await expect(page.getByRole('region', { name: 'Testes contra a morte' })).toBeVisible()
  // O mestre traz de volta: chega um ajuste de +1 PV. Ao voltar para a aba, a ficha o aplica sozinha.
  nuvem.tabela('ajustes_de_vida').push({ id: 1, participante_id: 'bruna', delta: 1, aplicado: false })
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByRole('region', { name: 'Testes contra a morte' })).toHaveCount(0)
  const salvas = await page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1') ?? '[]'))
  expect(salvas[0].estado).toMatchObject({ pvAtual: 1, morte: { sucessos: 0, falhas: 0 } })
})
