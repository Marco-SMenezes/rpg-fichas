import { expect, test, type Page } from '@playwright/test'
import { guardarFichas, guerreiro } from './fichas'
import { EU, ligarNuvem, OUTRO, type NuvemSimulada } from './nuvem-simulada'

const bia = { campanha_id: 'c1', usuario: OUTRO, apelido: 'Bia', personagem_id: 'f1', sistema: 'dnd5e', nivel: 3 }
const caio = { campanha_id: 'c1', usuario: 'caio-1', apelido: 'Caio', personagem_id: 'f2', sistema: 'dnd5e', nivel: 3 }

// Tabelas de tesouro inventadas só para o teste: o conteúdo de verdade mora na nuvem, nunca no repositório.
const TABELAS_DE_TESTE = {
  edicao: '2014',
  individual: [
    { nd: '0-4', linhas: [{ de: 1, ate: 100, moedas: { pc: { d: '1d6' } } }] },
    { nd: '5-10', linhas: [{ de: 1, ate: 100, moedas: { po: { d: '1d6', x: 10 } } }] },
  ],
  pilha: [
    { nd: '0-4', moedas: { pc: { d: '1d6', x: 100 } }, linhas: [{ de: 1, ate: 100 }] },
    {
      nd: '5-10',
      moedas: { po: { d: '1d6', x: 100 } },
      linhas: [
        { de: 1, ate: 50 },
        { de: 51, ate: 100, pedras: { d: '2d4', tipo: 'gema', valor: 50 }, magicos: [{ tabela: 'X', vezes: '1' }] },
      ],
    },
  ],
  magicos: { X: { raridade: 'raro', linhas: [{ de: 1, ate: 100, nome: 'Anel de teste +1' }] } },
  gemas: { '50': ['Alfa', 'Beta'] },
}

// Livro de outra edição, com covil por tema e raridade (também inventado).
const TABELAS_COVIL_DE_TESTE = {
  edicao: '2024',
  individual: [{ nd: '0-4', linhas: [{ de: 1, ate: 100, moedas: { po: { d: '1d6' } } }] }],
  pilha: [{ nd: '0-4', moedas: { po: { d: '1d4', x: 100 } }, itens: '1d4-1', linhas: [] }],
  magicos: {
    'arcano-comum': { raridade: 'comum', linhas: [{ de: 1, ate: 100, nome: 'Item alfa de teste' }] },
    'belico-comum': { raridade: 'comum', linhas: [{ de: 1, ate: 100, nome: 'Item beta de teste' }] },
  },
  temas: ['arcano', 'belico'],
  raridades: [{ nd: '0-4', linhas: [{ de: 1, ate: 100, raridade: 'comum' }] }],
}

async function abrir(page: Page, opcoes: { mestre?: boolean; sistema?: string; tabelas?: boolean; covil?: boolean } = {}): Promise<NuvemSimulada> {
  const nuvem = await ligarNuvem(page, {
    campanhas: [{ id: 'c1', nome: 'Mesa', mestre: opcoes.mestre === false ? OUTRO : EU, sistema: opcoes.sistema ?? 'dnd5e' }],
    membros: [bia, caio],
  })
  if (opcoes.tabelas) nuvem.tabela('livros_dados').push({ livro: 'dmg14', versao: 1, dados: TABELAS_DE_TESTE })
  if (opcoes.covil) nuvem.tabela('livros_dados').push({ livro: 'dmg24', versao: 1, dados: TABELAS_COVIL_DE_TESTE })
  await page.goto('#/c/c1/tesouro')
  return nuvem
}

async function adicionarItem(page: Page, nome: string, quantidade = '1') {
  await page.getByRole('button', { name: 'Adicionar item' }).click()
  const dialogo = page.getByRole('dialog', { name: 'Adicionar item ao butim' })
  await dialogo.getByRole('button', { name: 'Item em branco' }).click()
  await dialogo.getByLabel('Nome').fill(nome)
  await dialogo.getByLabel('Quantidade').fill(quantidade)
  await dialogo.getByRole('button', { name: 'Adicionar', exact: true }).click()
}

test.describe('Tesouro', () => {
  test('a aba só existe para o mestre de uma campanha de D&D 5e', async ({ page }) => {
    await abrir(page, { mestre: false })
    await expect(page.getByRole('link', { name: 'Tesouro' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Butim' })).toHaveCount(0)
  })

  test('monta o butim, divide as moedas e entrega nas fichas', async ({ page }) => {
    const nuvem = await abrir(page)
    await page.locator('input[name="moeda-po"]').fill('101')
    await page.locator('input[name="moeda-pp"]').fill('20')
    await adicionarItem(page, 'Espada longa +1')
    await adicionarItem(page, 'Poção de cura', '3')

    await expect(page.getByText('Sobram 1 PO')).toBeVisible()
    const colunaBia = page.getByRole('region', { name: 'Butim de Bia' })
    await expect(colunaBia.getByText('10 PP · 50 PO')).toBeVisible()

    await page.getByLabel('Dar Espada longa +1 a').selectOption({ label: 'Bia' })
    await expect(colunaBia.getByText('Espada longa +1')).toBeVisible()
    await page.getByLabel('Dar Poção de cura a').selectOption({ label: 'Dividir entre todos' })
    await expect(colunaBia.getByText('Poção de cura ×2')).toBeVisible()
    await expect(page.getByRole('region', { name: 'Butim de Caio' }).getByText('Poção de cura')).toBeVisible()

    await page.getByRole('button', { name: 'Entregar nas fichas' }).click()
    await expect.poll(() => nuvem.tabela('entregas_de_tesouro').length).toBe(2)
    const paraBia = nuvem.tabela('entregas_de_tesouro').find((e) => e.usuario === OUTRO)!
    expect(paraBia).toMatchObject({ campanha_id: 'c1', personagem_id: 'f1', moedas: { pc: 0, pp: 10, pe: 0, po: 50, pl: 0 } })
    expect((paraBia.itens as { nome: string; quantidade: number }[]).map((i) => [i.nome, i.quantidade])).toEqual([
      ['Espada longa +1', 1],
      ['Poção de cura', 2],
    ])

    // O que foi entregue sai do butim e fica guardado: só sobra 1 PO.
    await expect(page.getByRole('region', { name: 'Butim de Bia' }).getByText('Espada longa +1')).toHaveCount(0)
    await expect(page.locator('input[name="moeda-po"]')).toHaveValue('1')
    await expect(page.getByText('Aguardando')).toHaveCount(2)
    await expect.poll(() => (nuvem.tabela('butim_da_campanha')[0]?.dados as { moedas: { po: number } } | undefined)?.moedas.po).toBe(1)
  })

  test('parte de um item do catálogo, edita e adiciona', async ({ page }) => {
    const nuvem = await abrir(page)
    await page.getByRole('button', { name: 'Adicionar item' }).click()
    const dialogo = page.getByRole('dialog', { name: 'Adicionar item ao butim' })
    await dialogo.getByLabel('Buscar').fill('ESPADA lo')
    await dialogo.getByRole('button', { name: /^Espada longa/ }).click()
    // O livro preenche nome, valor e peso; dá para mudar tudo antes de entrar.
    await expect(dialogo.getByLabel('Nome')).toHaveValue('Espada longa')
    await expect(dialogo.getByLabel('Valor (PO)')).toHaveValue('15')
    await dialogo.getByLabel('Nome').fill('Espada longa +1')
    await dialogo.getByLabel('Item mágico').check()
    await dialogo.getByLabel('Bônus').selectOption('1')
    await dialogo.getByLabel('Quantidade').fill('2')
    await dialogo.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await expect(page.getByRole('strong').filter({ hasText: 'Espada longa +1' })).toBeVisible()
    await expect(page.getByText('Incomum · 15 PO cada')).toBeVisible()
    await expect
      .poll(() => (nuvem.tabela('butim_da_campanha')[0]?.dados as { itens: Record<string, unknown>[] } | undefined)?.itens[0])
      .toMatchObject({ itemId: 'espadaLonga', nome: 'Espada longa +1', quantidade: 2, magico: { bonus: 1 } })
  })

  test('edita um item que já está no butim', async ({ page }) => {
    const nuvem = await abrir(page)
    await adicionarItem(page, 'Adaga')
    await page.getByRole('button', { name: 'Editar Adaga' }).click()
    const dialogo = page.getByRole('dialog', { name: 'Editar item do butim' })
    await expect(dialogo.getByLabel('Nome')).toHaveValue('Adaga')
    await dialogo.getByLabel('Nome').fill('Adaga de prata')
    await dialogo.getByLabel('Valor (PO)').fill('100')
    await dialogo.getByRole('button', { name: 'Salvar' }).click()
    await expect(page.getByRole('strong').filter({ hasText: 'Adaga de prata' })).toBeVisible()
    await expect(page.getByRole('strong').filter({ hasText: /^Adaga$/ })).toHaveCount(0)
    await expect
      .poll(() => (nuvem.tabela('butim_da_campanha')[0]?.dados as { itens: Record<string, unknown>[] } | undefined)?.itens)
      .toMatchObject([{ nome: 'Adaga de prata', valorPo: 100 }])
  })

  test('o dano de uma arma própria se monta apertando os dados', async ({ page }) => {
    const nuvem = await abrir(page)
    await page.getByRole('button', { name: 'Adicionar item' }).click()
    const dialogo = page.getByRole('dialog', { name: 'Adicionar item ao butim' })
    await dialogo.getByRole('button', { name: 'Item em branco' }).click()
    await dialogo.getByLabel('Nome').fill('Lâmina do vento')
    await dialogo.getByRole('checkbox', { name: 'Arma' }).check()
    await expect(dialogo.getByRole('button', { name: 'Adicionar', exact: true })).toBeDisabled()
    await dialogo.getByRole('button', { name: 'Somar um d6 ao dano' }).click()
    await expect(dialogo.getByRole('button', { name: 'Tirar um d6 do dano' })).toHaveText(/1d6/)
    await dialogo.getByRole('button', { name: 'Somar um d6 ao dano' }).click()
    await dialogo.getByRole('button', { name: 'Somar um d4 ao dano' }).click()
    await expect(dialogo.getByRole('button', { name: 'Tirar um d6 do dano' })).toHaveText(/2d6/)
    await dialogo.getByLabel('Tipo de dano').selectOption('perfurante')
    await dialogo.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await expect
      .poll(() => (nuvem.tabela('butim_da_campanha')[0]?.dados as { itens: Record<string, unknown>[] } | undefined)?.itens)
      .toMatchObject([{ nome: 'Lâmina do vento', arma: { dano: '2d6+1d4', tipoDano: 'perfurante', alcance: 'corpo' } }])
  })

  test('arrasta um item do butim para a coluna de um jogador', async ({ page }) => {
    // No celular não há alça: lá se usa o "Dar a…".
    test.skip((page.viewportSize()?.width ?? 0) < 900, 'a alça só aparece no computador')
    await abrir(page)
    await adicionarItem(page, 'Espada longa +1')
    // Janela alta: o item e a coluna ficam à vista ao mesmo tempo, sem rolar no meio do arrasto.
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 3000 })
    const alca = page.getByRole('button', { name: 'Arrastar Espada longa +1' })
    const coluna = page.getByRole('region', { name: 'Butim de Bia' })
    const a = (await alca.boundingBox())!
    const c = (await coluna.boundingBox())!
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(a.x + 20, a.y + 20, { steps: 4 })
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2, { steps: 12 })
    await expect(page.locator('.tesouro__coluna--sobre')).toHaveCount(1)
    await page.mouse.up()
    await expect(coluna.getByText('Espada longa +1')).toBeVisible()
  })

  test('sem jogadores com ficha não há alça de arrastar', async ({ page }) => {
    const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU, sistema: 'dnd5e' }], membros: [] })
    void nuvem
    await page.goto('#/c/c1/tesouro')
    await adicionarItem(page, 'Espada longa +1')
    await expect(page.getByRole('button', { name: 'Arrastar Espada longa +1' })).toHaveCount(0)
  })

  test('sem tabelas de tesouro na nuvem o botão Sortear não aparece', async ({ page }) => {
    await abrir(page)
    await expect(page.getByRole('button', { name: 'Adicionar item' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sortear', exact: true })).toHaveCount(0)
  })

  test('sorteia uma pilha de tesouro e põe o resultado no butim', async ({ page }) => {
    // Dados sempre no máximo; tabelas inventadas para o teste (as de verdade só existem na nuvem).
    await page.addInitScript(() => {
      Math.random = () => 0.99
    })
    const nuvem = await abrir(page, { tabelas: true })
    await page.getByRole('button', { name: 'Sortear', exact: true }).click()
    const dialogo = page.getByRole('dialog', { name: 'Sortear tesouro' })
    await dialogo.getByRole('button', { name: '5–10', exact: true }).click()
    await dialogo.getByRole('button', { name: 'Sortear', exact: true }).click()
    const lista = dialogo.getByRole('list', { name: 'Resultado do sorteio' })
    await expect(lista.getByText('600 PO')).toBeVisible()
    await expect(lista.getByText('Beta (gema) ×8')).toBeVisible()
    await expect(lista.getByText('Anel de teste +1')).toBeVisible()
    await dialogo.getByRole('button', { name: 'Pôr no butim' }).click()

    await expect(page.locator('input[name="moeda-po"]')).toHaveValue('600')
    await expect(page.getByRole('strong').filter({ hasText: 'Beta (gema)' })).toBeVisible()
    await expect(page.getByRole('strong').filter({ hasText: 'Anel de teste +1' })).toBeVisible()
    await expect
      .poll(() => (nuvem.tabela('butim_da_campanha')[0]?.dados as { itens: Record<string, unknown>[] } | undefined)?.itens)
      .toMatchObject([
        { nome: 'Beta (gema)', quantidade: 8, valorPo: 50 },
        { nome: 'Anel de teste +1', quantidade: 1, magico: { raridade: 'raro', bonus: 1 } },
      ])
  })

  test('com duas edições, o covil da 2024 pede o tema e põe os itens no butim', async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0.99
    })
    await abrir(page, { tabelas: true, covil: true })
    await page.getByRole('button', { name: 'Sortear', exact: true }).click()
    const dialogo = page.getByRole('dialog', { name: 'Sortear tesouro' })
    await expect(dialogo.getByRole('button', { name: 'Pilha de tesouro' })).toBeVisible()
    await dialogo.getByRole('button', { name: '2024', exact: true }).click()
    await expect(dialogo.getByRole('button', { name: 'Tesouro de covil' })).toBeVisible()
    await dialogo.getByRole('button', { name: 'Bélicos' }).click()
    await dialogo.getByRole('button', { name: 'Sortear', exact: true }).click()
    const lista = dialogo.getByRole('list', { name: 'Resultado do sorteio' })
    // 1d4 de moedas no máximo (4 × 100) e 1d4−1 itens no máximo (3), todos do tema escolhido.
    await expect(lista.getByText('400 PO')).toBeVisible()
    await expect(lista.getByText('Item beta de teste')).toHaveCount(3)
    await expect(lista.getByText('Item alfa de teste')).toHaveCount(0)
    await dialogo.getByRole('button', { name: 'Pôr no butim' }).click()
    await expect(page.locator('input[name="moeda-po"]')).toHaveValue('400')
  })

  test('sorteia o tesouro individual de um grupo de criaturas', async ({ page }) => {
    await page.addInitScript(() => {
      Math.random = () => 0.99
    })
    await abrir(page, { tabelas: true })
    await page.getByRole('button', { name: 'Sortear', exact: true }).click()
    const dialogo = page.getByRole('dialog', { name: 'Sortear tesouro' })
    await dialogo.getByRole('button', { name: 'Individual', exact: true }).click()
    await dialogo.getByLabel('Criaturas').fill('3')
    await dialogo.getByRole('button', { name: 'Sortear', exact: true }).click()
    await expect(dialogo.getByRole('list', { name: 'Resultado do sorteio' }).getByText('18 PC')).toBeVisible()
    // Trocar o nível limpa o resultado.
    await dialogo.getByRole('button', { name: '5–10', exact: true }).click()
    await expect(dialogo.getByRole('list', { name: 'Resultado do sorteio' })).toHaveCount(0)
  })

  test('o butim fica guardado ao recarregar', async ({ page }) => {
    await abrir(page)
    await adicionarItem(page, 'Anel de proteção')
    await page.locator('input[name="moeda-pl"]').fill('7')
    await expect(page.getByText('Salvando…')).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('strong').filter({ hasText: 'Anel de proteção' })).toBeVisible()
    await expect(page.locator('input[name="moeda-pl"]')).toHaveValue('7')
  })

  test('mostra "Na ficha" quando o aparelho do jogador confirma', async ({ page }) => {
    const nuvem = await abrir(page)
    await page.locator('input[name="moeda-po"]').fill('10')
    await page.getByRole('button', { name: 'Entregar nas fichas' }).click()
    await expect(page.getByText('Aguardando')).toHaveCount(2)
    for (const e of nuvem.tabela('entregas_de_tesouro')) e.aplicado = true
    await expect(page.getByText('Na ficha')).toHaveCount(2, { timeout: 15_000 })
  })

  test('sem nada a entregar o botão fica desligado, e dá para devolver um item', async ({ page }) => {
    await abrir(page)
    await expect(page.getByRole('button', { name: 'Entregar nas fichas' })).toBeDisabled()
    await adicionarItem(page, 'Adaga')
    await page.getByLabel('Dar Adaga a').selectOption({ label: 'Caio' })
    await expect(page.getByRole('button', { name: 'Entregar nas fichas' })).toBeEnabled()
    await page.getByRole('button', { name: 'Devolver Adaga de Caio' }).click()
    await expect(page.getByRole('button', { name: 'Entregar nas fichas' })).toBeDisabled()
  })
})

test.describe('Tesouro no aparelho do jogador', () => {
  test('a ficha recebe moedas e itens uma vez só, e a entrega é confirmada', async ({ page }) => {
    const ficha = guerreiro(1)
    const nuvem = await ligarNuvem(page, {
      campanhas: [{ id: 'c1', nome: 'Mesa', mestre: OUTRO }],
      membros: [{ campanha_id: 'c1', usuario: EU, apelido: 'Eu', personagem_id: ficha.id, sistema: 'dnd5e' }],
    })
    nuvem.tabela('entregas_de_tesouro').push({
      id: 1,
      campanha_id: 'c1',
      usuario: EU,
      personagem_id: ficha.id,
      aplicado: false,
      moedas: { pc: 0, pp: 0, pe: 0, po: 250, pl: 0 },
      itens: [
        { uid: 'a', nome: 'Anel de proteção', quantidade: 1, peso: 0, magico: { raridade: 'raro', sintonia: true, sintonizado: false, bonus: 1 } },
      ],
    })
    await guardarFichas(page, [ficha])
    await page.goto(`#/p/${ficha.id}`)
    await expect.poll(() => nuvem.tabela('entregas_de_tesouro')[0]!.aplicado).toBe(true)
    const guardada = await page.evaluate(() => JSON.parse(localStorage.getItem('tomo:personagens:v1')!)[0])
    expect(guardada.moedas.po).toBe(ficha.moedas.po + 250)
    expect(guardada.inventario.find((i: { nome: string }) => i.nome === 'Anel de proteção')).toMatchObject({ quantidade: 1, equipado: false })
    expect(guardada.entregasDeTesouroAplicadas).toEqual([1])
  })
})
