import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { ligarNuvem, vigiarErros } from './nuvem-simulada'
import { criarPersonagem } from '../src/regras/dnd5e/motor/criacao'
import { MAGIAS, MAGIA_POR_ID } from '../src/regras/dnd5e/dados/magias'
import { rascunhoInicial } from '../src/app/paginas/criacao/rascunho'
import type { Personagem } from '../src/regras/dnd5e/tipos'

function conjurador(classeId: string, magias: string[], extra: Partial<Personagem> = {}): Personagem {
  const p = criarPersonagem({
    nome: 'Teste',
    conceito: '',
    jogador: '',
    racaId: 'humano',
    subracaId: null,
    classeId,
    subclasseId: classeId === 'clerigo' ? 'vida' : null,
    antecedenteId: 'soldado',
    metodoAtributos: 'manual',
    atributosBase: { for: 10, des: 12, con: 12, int: 15, sab: 14, car: 15 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
  })
  return { ...p, id: 'pj-1', magias: magias.map((id) => ({ id, preparada: true })), ...extra }
}

const caixa = (page: Page, id: string) => page.getByRole('checkbox', { name: `Escolher ${MAGIA_POR_ID[id]!.nome}`, exact: true })
const escolher = (page: Page) => page.getByRole('button', { name: 'Escolher magias', exact: true }).first()
const guardada = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0] as Personagem)

async function abrir(page: Page, ficha: Personagem) {
  await ligarNuvem(page, { logado: false })
  await guardarFichas(page, [ficha])
  await page.goto(`#/p/${ficha.id}`)
  await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Magias', exact: true }).click()
}

const BARDO = ['luz', 'mensagem', 'enfeiticar-pessoa', 'sono', 'curar-ferimentos']

test.describe('travas de magia na ficha', () => {
  test('o 4º truque do mago não entra, e o motivo aparece', async ({ page }) => {
    const erros = vigiarErros(page)
    await abrir(page, conjurador('mago', ['luz', 'mensagem', 'consertar']))
    await escolher(page).click()
    await expect(caixa(page, 'amizade')).toBeDisabled()
    await expect(page.getByText('Você já tem os 3 truques deste nível.')).toBeVisible()
    expect(erros).toEqual([])
  })

  test('magia antiga fica fixa; a recém-marcada se desfaz até fechar a janela', async ({ page }) => {
    await abrir(page, conjurador('bardo', BARDO))
    await escolher(page).click()
    await expect(caixa(page, 'sono')).toBeDisabled()
    await caixa(page, 'queda-suave').check()
    await expect(caixa(page, 'queda-suave')).toBeEnabled()
    await page.keyboard.press('Escape')
    await escolher(page).click()
    await expect(caixa(page, 'queda-suave')).toBeDisabled()
  })

  test('preparar para no limite', async ({ page }) => {
    const p = conjurador('clerigo', [])
    const magias = ['detectar-magia', 'santuario', 'comando', 'detectar-veneno-e-doenca'].map((id, i) => ({ id, preparada: i < 3 }))
    await abrir(page, { ...p, magias })
    const caixaPreparada = (id: string) => page.getByRole('checkbox', { name: `${MAGIA_POR_ID[id]!.nome} preparada`, exact: true })
    await expect(caixaPreparada('detectar-veneno-e-doenca')).toBeDisabled()
    await expect(page.getByText('Você já preparou as 3 magias deste nível.')).toBeVisible()
    await caixaPreparada('comando').uncheck()
    await expect(caixaPreparada('detectar-veneno-e-doenca')).toBeEnabled()
  })

  test('ficha acima do limite avisa e deixa tirar só o excesso', async ({ page }) => {
    await abrir(page, conjurador('mago', ['luz', 'mensagem', 'consertar', 'amizade']))
    await expect(page.getByText('Truques 4/3: há magias a mais.')).toBeVisible()
    await escolher(page).click()
    await caixa(page, 'amizade').uncheck()
    await expect(caixa(page, 'luz')).toBeDisabled()
  })

  test('com a liberação do mestre troca à vontade, até concluir', async ({ page }) => {
    await abrir(page, conjurador('bardo', BARDO, { liberacoes: { 'editar-magias': 1 } }))
    await expect(page.getByText('O mestre liberou editar as magias.')).toBeVisible()
    await escolher(page).click()
    await caixa(page, 'sono').uncheck()
    await caixa(page, 'queda-suave').check()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Concluir edição' }).first().click()
    await escolher(page).click()
    await expect(caixa(page, 'queda-suave')).toBeDisabled()
  })

  test('cópia liberada: mostra o custo, desconta o ouro e gasta a liberação', async ({ page }) => {
    const moedas = { pc: 0, pp: 0, pe: 0, po: 200, pl: 0 }
    await abrir(page, conjurador('mago', [], { liberacoes: { 'copiar-magia': 1 }, moedas }))
    await page.getByRole('button', { name: 'Copiar para o grimório' }).first().click()
    await page.getByRole('radio', { name: /^Sono/ }).check()
    await expect(page.getByText('Custa 50 po e leva 2 h.')).toBeVisible()
    await page.getByRole('button', { name: 'Copiar', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Copiar para o grimório' })).toHaveCount(0)
    const p = await guardada(page)
    expect(p.moedas.po).toBe(150)
    expect(p.magias).toMatchObject([{ id: 'sono', copiada: true }])
  })
})

test.describe('Arcana Mística na ficha', () => {
  test('conjurar a magia da Arcana usa o recurso, sem espaço, e só uma vez', async ({ page }) => {
    const magia = MAGIAS.find((m) => m.nivel === 6 && m.classes.includes('bruxo'))!
    await abrir(page, conjurador('bruxo', [magia.id], { nivel: 11, subclasseId: 'corruptor' }))
    const linha = page.locator('.magia__linha').filter({ hasText: magia.nome })
    await linha.getByRole('button', { name: 'Conjurar', exact: true }).click()
    await expect(linha.getByRole('button', { name: 'Usada', exact: true })).toBeDisabled()
    expect((await guardada(page)).estado.recursosGastos).toMatchObject({ 'arcana-6': 1 })
  })
})

test.describe('travas de magia ao subir de nível e na criação', () => {
  test('o bardo troca uma magia só, e a troca é gravada', async ({ page }) => {
    await abrir(page, conjurador('bardo', ['luz', 'mensagem', 'enfeiticar-pessoa', 'sono', 'curar-ferimentos', 'disfarcar-se']))
    await page.getByRole('button', { name: 'Subir de nível' }).first().click()
    await expect(caixa(page, 'luz')).toBeDisabled()
    await caixa(page, 'sono').uncheck()
    await expect(caixa(page, 'enfeiticar-pessoa')).toBeDisabled()
    await caixa(page, 'queda-suave').check()
    await page.getByRole('button', { name: 'Subir para o 2º nível' }).click()
    await expect.poll(async () => (await guardada(page)).nivel).toBe(2)
    const ids = (await guardada(page)).magias.map((m) => m.id)
    expect(ids).toContain('queda-suave')
    expect(ids).not.toContain('sono')
  })

  test('trocar de subclasse na janela não leva as magias marcadas para a outra', async ({ page }) => {
    await ligarNuvem(page, { logado: false })
    await guardarFichas(page, [guerreiro(2)])
    await page.goto('#/p/guerreiro-2')
    await page.getByRole('button', { name: 'Subir de nível', exact: true }).first().click()
    await page.getByRole('radio', { name: /^Cavaleiro Arcano/ }).check()
    const magias = page.locator('summary', { hasText: 'Magias' })
    if (!(await caixa(page, 'luz').isVisible())) await magias.click()
    await caixa(page, 'luz').check()
    await page.getByRole('radio', { name: /^Campeão/ }).check()
    await page.getByRole('button', { name: 'Subir para o 3º nível' }).click()
    await expect.poll(async () => (await guardada(page)).nivel).toBe(3)
    expect((await guardada(page)).magias).toEqual([])
  })

  test('na criação o mago não passa dos truques', async ({ page }) => {
    await ligarNuvem(page, { logado: false })
    const rascunho = {
      ...rascunhoInicial(),
      nome: 'Mira',
      racaId: 'humano',
      subracaId: null,
      classeId: 'mago',
      antecedenteId: 'soldado',
      passo: 6,
      alcancado: 6,
      magias: ['luz', 'mensagem', 'consertar'].map((id) => ({ id, preparada: true })),
    }
    await page.addInitScript((r) => localStorage.setItem('tomo:rascunho:v1', JSON.stringify(r)), rascunho)
    await page.goto('#/novo')
    await expect(page.locator('h1')).toHaveText('Magias')
    await expect(caixa(page, 'amizade')).toBeDisabled()
    await caixa(page, 'luz').uncheck()
    await expect(caixa(page, 'amizade')).toBeEnabled()
  })
})
