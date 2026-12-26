import { expect, test, type Page } from '@playwright/test'
import { guardarFichas } from './fichas'
import { campanha, EU, ligarNuvem, OUTRO, type NuvemSimulada } from './nuvem-simulada'
import { criarPersonagem } from '../src/regras/dnd5e/motor/criacao'

const URL = 'https://msvdwmrpzgyexjmcxsje.supabase.co/rest/v1'
const CAIXA = 'Trocar um truque ao subir de nível'
const bia = { campanha_id: 'c1', usuario: OUTRO, apelido: 'Bia', personagem_id: 'f1', sistema: 'dnd5e', classe: 'mago', nivel: 3 }

async function abrir(page: Page, opcoes: { dados?: Record<string, unknown>; membros?: Record<string, unknown>[] } = {}): Promise<NuvemSimulada> {
  const nuvem = await ligarNuvem(page, { campanhas: [campanha({ id: 'c1', mestre: EU, ...opcoes.dados })], membros: opcoes.membros ?? [bia] })
  await page.goto('#/c/c1')
  await expect(page.getByText('Bia', { exact: true })).toBeVisible()
  return nuvem
}

const menu = (page: Page) => page.getByRole('button', { name: 'Mais ações de Bia', exact: true })
const editarMagias = (page: Page) => page.getByRole('menuitem', { name: /^Liberar editar magias/ })
const copia = (page: Page) => page.getByRole('menuitem', { name: /^Liberar copiar magia/ })
/** Abre o menu da linha e escolhe a ação. */
const escolher = async (page: Page, acao: ReturnType<typeof copia>) => {
  await menu(page).click()
  await acao.click()
}
const aguardando = (page: Page) => page.getByText('aguardando o aparelho de Bia')

test.describe('Mesa: opção de regra e liberações', () => {
  test('a troca de truque nasce desligada, e o mestre liga e desliga', async ({ page }) => {
    const nuvem = await abrir(page)
    await page.getByRole('button', { name: 'Editar campanha', exact: true }).click()
    const caixa = page.getByRole('checkbox', { name: CAIXA })
    const guardada = () => (nuvem.tabela('campanhas')[0]!.opcoes as Record<string, boolean>)['troca-de-truques']
    await expect(caixa).not.toBeChecked()
    await caixa.click()
    await expect.poll(guardada).toBe(true)
    await expect(caixa).toBeChecked()
    await caixa.click()
    await expect.poll(guardada).toBe(false)
    await expect(caixa).not.toBeChecked()
  })

  test('campanha personalizada não tem a caixa nem as liberações', async ({ page }) => {
    await abrir(page, { dados: { sistema: 'personalizada' }, membros: [{ ...bia, sistema: 'livre', classe: null }] })
    await expect(menu(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'Editar campanha', exact: true }).click()
    await expect(page.getByText('Nome da campanha')).toBeVisible()
    await expect(page.getByRole('checkbox', { name: CAIXA })).toHaveCount(0)
  })

  test('sem XP automático o mestre libera, e dois toques dão duas cópias', async ({ page }) => {
    const nuvem = await abrir(page)
    await expect(aguardando(page)).toHaveCount(0)
    await escolher(page, editarMagias(page))
    await expect(aguardando(page)).toBeVisible()
    await escolher(page, copia(page))
    await expect.poll(() => nuvem.tabela('ajustes_de_nivel').length).toBe(2)
    await escolher(page, copia(page))
    await expect.poll(() => nuvem.tabela('ajustes_de_nivel').length).toBe(3)
    expect(nuvem.tabela('ajustes_de_nivel').map((x) => x.liberacao)).toEqual(['editar-magias', 'copiar-magia', 'copiar-magia'])
    expect(nuvem.tabela('ajustes_de_nivel')[0]).toMatchObject({ campanha_id: 'c1', usuario: OUTRO, personagem_id: 'f1', xp: null, liberar: null })
  })

  test('liberar cópia só aparece para mago', async ({ page }) => {
    await abrir(page, { membros: [{ ...bia, classe: 'guerreiro' }] })
    await menu(page).click()
    await expect(editarMagias(page)).toBeVisible()
    await expect(copia(page)).toHaveCount(0)
  })

  test('com XP automático o aviso de aguardando aparece uma vez só', async ({ page }) => {
    await abrir(page, { dados: { xp_automatico: true } })
    await escolher(page, editarMagias(page))
    await expect(aguardando(page)).toHaveCount(1)
  })

  test('jogador não vê os botões de liberar', async ({ page }) => {
    await abrir(page, { dados: { mestre: OUTRO } })
    await expect(menu(page)).toHaveCount(0)
  })
})

test.describe('Ficha do jogador: recado de liberação', () => {
  const mago = () => ({
    ...criarPersonagem({
      nome: 'Mira',
      conceito: '',
      jogador: '',
      racaId: 'humano',
      subracaId: null,
      classeId: 'mago',
      antecedenteId: 'soldado',
      metodoAtributos: 'manual',
      atributosBase: { for: 10, des: 12, con: 12, int: 15, sab: 14, car: 10 },
      periciasEscolhidas: [],
      especializacoes: [],
      ferramentasEscolhidas: [],
      idiomasEscolhidos: [],
      equipamento: {},
    }),
    id: 'f1',
  })
  const recado = (liberacao: string) => ({
    id: 1,
    campanha_id: 'c1',
    usuario: EU,
    personagem_id: 'f1',
    xp: null,
    liberar: null,
    liberacao,
    aplicado: false,
  })

  async function receber(page: Page, chave: string) {
    const nuvem = await ligarNuvem(page, {
      campanhas: [campanha({ id: 'c1', mestre: OUTRO })],
      membros: [{ campanha_id: 'c1', usuario: EU, personagem_id: 'f1' }],
    })
    nuvem.tabela('ajustes_de_nivel').push(recado(chave))
    await guardarFichas(page, [mago()])
    await page.goto('#/p/f1')
    await page.getByRole('navigation', { name: 'Seções da ficha' }).getByRole('button', { name: 'Magias', exact: true }).click()
    return nuvem
  }

  test('a cópia liberada faz o botão aparecer e o recado é confirmado', async ({ page }) => {
    const nuvem = await receber(page, 'copiar-magia')
    await expect(page.getByRole('button', { name: 'Copiar para o grimório', exact: true })).toBeVisible()
    await expect.poll(() => nuvem.tabela('ajustes_de_nivel')[0]!.aplicado).toBe(true)
  })

  test('chave que o app não conhece fica pendente', async ({ page }) => {
    const nuvem = await receber(page, 'coisa-de-outro-sistema')
    await expect.poll(() => nuvem.chamadas.some((c) => c.startsWith('GET ajustes_de_nivel'))).toBe(true)
    await page.waitForTimeout(1000)
    expect(nuvem.tabela('ajustes_de_nivel')[0]!.aplicado).toBe(false)
  })
})

test.describe('Nuvem simulada: política da 0026', () => {
  test('liberação vale sem XP automático; XP não; um tipo por recado', async ({ page }) => {
    await ligarNuvem(page, {
      campanhas: [campanha({ id: 'c1' }), campanha({ id: 'c2', xp_automatico: true })],
      membros: [
        { campanha_id: 'c1', usuario: OUTRO, personagem_id: 'f1' },
        { campanha_id: 'c2', usuario: OUTRO, personagem_id: 'f1' },
      ],
    })
    await page.goto('#/campanhas')
    const inserir = (corpo: Record<string, unknown>) =>
      page.evaluate(
        async ([u, c]) => (await fetch(`${u}/ajustes_de_nivel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: c })).status,
        [URL, JSON.stringify({ usuario: OUTRO, personagem_id: 'f1', ...corpo })] as const,
      )
    expect(await inserir({ campanha_id: 'c1', liberacao: 'editar-magias' })).toBe(200)
    expect(await inserir({ campanha_id: 'c1', xp: 10 })).toBe(403)
    expect(await inserir({ campanha_id: 'c1', liberacao: 'editar-magias', personagem_id: 'outra' })).toBe(403)
    expect(await inserir({ campanha_id: 'c2', xp: 10, liberacao: 'editar-magias' })).toBe(403)
    expect(await inserir({ campanha_id: 'c1', liberacao: 'Chave Ruim' })).toBe(403)
  })
})

test.describe('Nuvem simulada: confirmação de liberação', () => {
  test('a confirmação antiga não consome a liberação', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [campanha({ id: 'c1' })], membros: [{ campanha_id: 'c1', usuario: EU, personagem_id: 'f9' }] })
    nuvem
      .tabela('ajustes_de_nivel')
      .push({ id: 1, campanha_id: 'c1', usuario: EU, personagem_id: 'f9', xp: null, liberar: null, liberacao: 'editar-magias', aplicado: false })
    await page.goto('#/campanhas')
    const confirmar = (rpc: string) =>
      page.evaluate(
        async (u) => (await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"a":1}' })).status,
        `${URL}/rpc/${rpc}`,
      )
    await confirmar('confirmar_ajuste_de_nivel')
    expect(nuvem.tabela('ajustes_de_nivel')[0]!.aplicado).toBe(false)
    await confirmar('confirmar_liberacao_do_mestre')
    expect(nuvem.tabela('ajustes_de_nivel')[0]!.aplicado).toBe(true)
  })
})

test.describe('Opção de troca de truque na subida', () => {
  const bardo = () => ({
    ...criarPersonagem({
      nome: 'Lira',
      conceito: '',
      jogador: '',
      racaId: 'humano',
      subracaId: null,
      classeId: 'bardo',
      antecedenteId: 'soldado',
      metodoAtributos: 'manual',
      atributosBase: { for: 10, des: 12, con: 12, int: 10, sab: 10, car: 15 },
      periciasEscolhidas: [],
      especializacoes: [],
      ferramentasEscolhidas: [],
      idiomasEscolhidos: [],
      equipamento: {},
    }),
    id: 'f1',
    magias: ['luz', 'mensagem', 'enfeiticar-pessoa', 'sono', 'curar-ferimentos', 'disfarcar-se'].map((id) => ({ id, preparada: true })),
  })
  const membro = { campanha_id: 'c1', usuario: EU, personagem_id: 'f1' }
  const luz = (page: Page) => page.getByRole('checkbox', { name: 'Escolher Luz', exact: true })

  async function subir(page: Page) {
    await page.goto('#/p/f1')
    await page.getByRole('button', { name: 'Subir de nível', exact: true }).first().click()
  }

  test('com a opção ligada na campanha, a subida deixa trocar um truque', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [campanha({ id: 'c1', mestre: OUTRO, opcoes: { 'troca-de-truques': true } })], membros: [membro] })
    await guardarFichas(page, [bardo()])
    await subir(page)
    await expect(luz(page)).toBeEnabled()
    await luz(page).uncheck()
    await expect(page.getByRole('checkbox', { name: 'Escolher Mensagem', exact: true })).toBeDisabled()
  })

  test('com a opção desligada o truque não sai', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [campanha({ id: 'c1', mestre: OUTRO })], membros: [membro] })
    await guardarFichas(page, [bardo()])
    await subir(page)
    await expect(luz(page)).toBeDisabled()
  })

  test('sem internet vale a resposta guardada no aparelho', async ({ page }) => {
    await ligarNuvem(page, { campanhas: [], membros: [] })
    await page.route(/\.supabase\.co\/rest\//, (route) => route.abort())
    await page.addInitScript(() =>
      localStorage.setItem('tomo:regras-campanha:f1', JSON.stringify({ sobXp: false, opcoes: { 'troca-de-truques': true } })),
    )
    await guardarFichas(page, [bardo()])
    await subir(page)
    await expect(luz(page)).toBeEnabled()
  })
})
