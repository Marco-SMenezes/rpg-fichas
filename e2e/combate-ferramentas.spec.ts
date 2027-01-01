import { expect, test, type Page } from '@playwright/test'
import { personagemDoMestre } from './fichas'
import { EU, ligarNuvem, participante, type NuvemSimulada } from './nuvem-simulada'

const aliado = (id: string, nome: string, pv = 10, extra = {}) =>
  participante({ id, nome, usuario: null, personagem_id: null, pv, pv_max: 20, morte_sucessos: null, morte_falhas: null, iniciativa: 15, ...extra })
const botao = (page: Page, rotulo: string) => page.getByRole('button', { name: rotulo, exact: true })
const pv = (nuvem: NuvemSimulada, id: string) => nuvem.tabela('participantes').find((x) => x.id === id)!.pv

async function abrir(page: Page, participantes: ReturnType<typeof aliado>[], combate = {}): Promise<NuvemSimulada> {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', mestre: EU }], combates: [combate], participantes })
  await page.goto('#/c/c1/combate')
  return nuvem
}

test.describe('ferramentas do mestre no combate', () => {
  test('Desfazer devolve a vida de antes da última mudança', async ({ page }) => {
    const nuvem = await abrir(page, [aliado('lia', 'Capitã Lia')])
    await expect(botao(page, 'Desfazer')).toBeDisabled()
    await botao(page, 'Tirar 1 PV de Capitã Lia').click()
    await expect.poll(() => pv(nuvem, 'lia')).toBe(9)
    await botao(page, 'Desfazer').click()
    await expect.poll(() => pv(nuvem, 'lia')).toBe(10)
    await expect(botao(page, 'Desfazer')).toBeDisabled()
  })

  test('condição com rodadas acaba no fim do turno de quem a tem', async ({ page }) => {
    const nuvem = await abrir(page, [aliado('lia', 'Capitã Lia'), aliado('rex', 'Rex', 10, { iniciativa: 5 })], { vez: 'lia' })
    await botao(page, 'Condições de Capitã Lia').click()
    await page.getByRole('checkbox', { name: 'Amedrontado' }).click()
    await expect(page.getByRole('checkbox', { name: 'Amedrontado' })).toBeChecked()
    await page.getByLabel('Rodadas de Amedrontado em Capitã Lia').fill('1')
    await page.getByRole('button', { name: 'Fechar' }).click()
    await expect(page.getByText('Amedrontado (1)')).toBeVisible()
    await botao(page, 'Próximo turno').click()
    await expect.poll(() => nuvem.tabela('participantes').find((x) => x.id === 'lia')!.condicoes).toEqual([])
    await expect(page.getByText('Capitã Lia: Amedrontado acabou.')).toBeVisible()
  })

  test('Desfazer volta a troca de turno, com a condição que acabou nela', async ({ page }) => {
    const nuvem = await abrir(page, [aliado('lia', 'Capitã Lia'), aliado('rex', 'Rex', 10, { iniciativa: 5 })], { vez: 'lia' })
    const combate = () => nuvem.tabela('combates')[0]!
    const condicoes = () => nuvem.tabela('participantes').find((x) => x.id === 'lia')!.condicoes
    await botao(page, 'Condições de Capitã Lia').click()
    await page.getByRole('checkbox', { name: 'Amedrontado' }).click()
    await page.getByLabel('Rodadas de Amedrontado em Capitã Lia').fill('1')
    await page.getByRole('button', { name: 'Fechar' }).click()
    await botao(page, 'Tirar 1 PV de Capitã Lia').click()
    await expect.poll(() => pv(nuvem, 'lia')).toBe(9)
    await botao(page, 'Próximo turno').click()
    await expect.poll(() => combate().vez).toBe('rex')
    await botao(page, 'Desfazer').click()
    await expect.poll(() => combate().vez).toBe('lia')
    await expect.poll(condicoes).toEqual(['Amedrontado'])
    await expect(page.getByText('Amedrontado (1)')).toBeVisible()
    expect(pv(nuvem, 'lia')).toBe(9)
    await botao(page, 'Desfazer').click()
    await expect.poll(() => pv(nuvem, 'lia')).toBe(10)
  })

  test('quem concentra e toma dano pede teste de Constituição; cair acaba a concentração', async ({ page }) => {
    await abrir(page, [aliado('lia', 'Capitã Lia', 3)])
    await botao(page, 'Condições de Capitã Lia').click()
    await page.getByRole('checkbox', { name: 'Concentrando numa magia' }).check()
    await page.getByRole('button', { name: 'Fechar' }).click()
    await expect(page.getByText('Concentrando')).toBeVisible()
    await botao(page, 'Tirar 1 PV de Capitã Lia').click()
    await expect(page.getByText('teste de Constituição para manter a concentração, CD 10')).toBeVisible()
    await botao(page, 'Tirar 1 PV de Capitã Lia').click()
    await botao(page, 'Tirar 1 PV de Capitã Lia').click()
    await expect(page.getByText('Capitã Lia caiu e perdeu a concentração.')).toBeVisible()
  })

  test('dano em área: quem passa na salvaguarda toma metade', async ({ page }) => {
    const nuvem = await abrir(page, [aliado('lia', 'Capitã Lia', 20), aliado('rex', 'Rex', 20)])
    await botao(page, 'Dano em área').click()
    await page.getByLabel('Dano', { exact: true }).fill('9')
    await page.getByRole('checkbox', { name: 'Capitã Lia' }).check()
    await page.getByRole('checkbox', { name: 'Rex' }).check()
    await page.getByRole('checkbox', { name: 'Passou na salvaguarda' }).last().check()
    await page.getByRole('button', { name: /Aplicar em 2/ }).click()
    await expect.poll(() => pv(nuvem, 'lia')).toBe(11)
    await expect.poll(() => pv(nuvem, 'rex')).toBe(16)
    await botao(page, 'Desfazer').click()
    await expect.poll(() => pv(nuvem, 'rex')).toBe(20)
  })
})

test.describe('ataque do mestre: só o dano, sem rolar dado', () => {
  async function comEsqueleto(page: Page) {
    const nuvem = await abrir(page, [
      aliado('lia', 'Capitã Lia', 12),
      aliado('rex', 'Rex', 20),
      participante({ id: 'esq', nome: 'Esqueleto', tipo: 'monstro', usuario: null, personagem_id: null, resumo: 'Monstro · Morto-vivo', pv: null, pv_max: null, ca: null, iniciativa: 5 }),
    ])
    nuvem.tabela('segredos_do_combate').push({
      participante_id: 'esq',
      pv: 30,
      pv_max: 30,
      pv_temp: 0,
      ca: 13,
      condicoes: [],
      monstro: personagemDoMestre('Esqueleto', 'inimigo', { tipo: 'Morto-vivo', pv: 30, resistencias: 'cortante', imunidades: 'veneno' }),
    })
    await page.reload()
    return nuvem
  }
  const pvDoEsqueleto = (nuvem: NuvemSimulada) => nuvem.tabela('segredos_do_combate').find((x) => x.participante_id === 'esq')!.pv

  test('um alvo da lista: escolhe como atacou, digita o dano e a resistência entra sozinha', async ({ page }) => {
    const nuvem = await comEsqueleto(page)
    await botao(page, 'Atacar com Capitã Lia').click()
    await page.getByLabel('Nome do ataque').fill('Espada')
    await page.getByLabel('Tipo de dano').selectOption('cortante')
    await page.getByLabel('Dano', { exact: true }).fill('10')
    await page.getByLabel('Alvo', { exact: true }).selectOption({ label: 'Esqueleto' })
    await expect(page.getByText('5 de dano (resistência a cortante)')).toBeVisible()
    await page.getByRole('button', { name: 'Aplicar em Esqueleto' }).click()
    await expect.poll(() => pvDoEsqueleto(nuvem)).toBe(25)
  })

  test('com "Dano em área" marcado, aparecem as marcas de quem foi acertado', async ({ page }) => {
    const nuvem = await comEsqueleto(page)
    await botao(page, 'Atacar com Capitã Lia').click()
    await expect(page.getByRole('checkbox', { name: 'Rex' })).toHaveCount(0)
    await page.getByRole('checkbox', { name: 'Dano em área' }).check()
    await page.getByLabel('Tipo de dano').selectOption('cortante')
    await page.getByLabel('Dano', { exact: true }).fill('10')
    await page.getByRole('checkbox', { name: 'Esqueleto' }).check()
    await page.getByRole('checkbox', { name: 'Rex' }).check()
    await page.getByRole('button', { name: /Aplicar em 2/ }).click()
    await expect.poll(() => pvDoEsqueleto(nuvem)).toBe(25)
    await expect.poll(() => pv(nuvem, 'rex')).toBe(10)
  })
})
