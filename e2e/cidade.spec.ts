import { expect, test, type Page } from '@playwright/test'
import { abrirAjustes, EU, OUTRO, ligarNuvem, vigiarErros } from './nuvem-simulada'

/** No celular a ficha da construção abre pelo botão "Editar". */
async function editar(page: Page) {
  const botao = page.getByRole('button', { name: 'Editar', exact: true })
  if (await botao.isVisible()) await botao.click()
}

type Cidade = {
  visao: string
  deCima?: boolean
  torresPostas?: unknown[]
  torresTiradas?: unknown[]
  ruas: unknown[]
  pecas: { tipo: string; telhado?: number; formato: string; giro: number; nome: string }[]
}

async function tocar(page: Page, x: number, y: number) {
  const tela = page.getByRole('img', { name: /^Mapa / })
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await tela.click({ position: { x: q.width * x, y: q.height * y } })
}

test('o mestre gera uma cidade, personaliza uma casa e desfaz', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Gerar', exact: true }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: Cidade }).dados
  await expect(page.getByRole('img', { name: 'Mapa Cidade 1' })).toBeVisible()
  expect(dados().pecas.length).toBeGreaterThan(30)

  await abrirAjustes(page)
  await page.getByRole('button', { name: 'Gerar de novo' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Salvo' })).toBeVisible()

  // Numa cidade em branco, o toque sempre constrói (na gerada, pode cair sobre uma árvore sorteada).
  await page.getByRole('link', { name: 'Voltar aos mapas' }).click()
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  await expect(page.getByRole('img', { name: 'Mapa Cidade 2' })).toBeVisible()
  const dela = () => (nuvem.tabela('mapas')[1] as { dados: Cidade }).dados
  await tocar(page, 0.5, 0.5)
  await expect.poll(() => dela().pecas.length).toBe(1)

  await page.getByRole('button', { name: 'Girar ↻' }).click()
  await editar(page)
  const ficha = page.getByRole('region', { name: 'Casa' })
  await ficha.getByRole('button', { name: 'Sobrado' }).click()
  await ficha.getByRole('button', { name: 'Cores', exact: true }).click()
  await ficha.getByRole('button', { name: 'Azul', exact: true }).first().click()
  await ficha.getByRole('button', { name: 'Nome e texto' }).click()
  await ficha.getByLabel('Nome', { exact: true }).fill('Casa do ferreiro')
  await expect.poll(() => dela().pecas.at(-1)).toMatchObject({ telhado: 4, formato: 'sobrado', giro: 15, nome: 'Casa do ferreiro' })

  await page.getByRole('button', { name: 'Desfazer' }).click()
  await abrirAjustes(page)
  await page.getByRole('button', { name: 'De cima', exact: true }).click()
  await expect.poll(() => dela().deCima).toBe(true)
  expect(erros).toEqual([])
})

test('a cidade nasce do lugar no mapa de região e abre por ele', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova região' }).click()
  await page.getByRole('button', { name: 'Lugar', exact: true }).click()
  await tocar(page, 0.5, 0.5)
  await page.getByLabel('Nome do lugar').fill('Pedravale')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  await tocar(page, 0.5, 0.5)
  await page.getByRole('button', { name: 'Criar a cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  await expect(page.getByRole('img', { name: 'Mapa Pedravale' })).toBeVisible()
  await expect.poll(() => (nuvem.tabela('mapas')[0] as { dados: { lugares: { cidadeId?: string }[] } }).dados.lugares[0]?.cidadeId).toBeTruthy()

  await page.getByRole('link', { name: 'Voltar aos mapas' }).click()
  await page.getByRole('link', { name: /Região 1/ }).click()
  await tocar(page, 0.5, 0.5)
  await page.getByRole('link', { name: 'Abrir a cidade' }).click()
  await expect(page.getByRole('img', { name: 'Mapa Pedravale' })).toBeVisible()
  expect(erros).toEqual([])
})

test('o mestre libera a cidade, e o nome só vai quando revelado', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  await tocar(page, 0.5, 0.5)
  await editar(page)
  await page.getByRole('button', { name: 'Nome e texto' }).click()
  await page.getByRole('region', { name: 'Casa' }).getByLabel('Nome', { exact: true }).fill('Esconderijo')
  const publicada = () => nuvem.tabela('regioes_dos_jogadores')[0] as { dados: Cidade } | undefined
  const nomes = () => publicada()?.dados.pecas.map((p) => p.nome)

  await abrirAjustes(page)
  await page.getByLabel('Os jogadores podem ver este mapa').check()
  await expect.poll(nomes).toEqual([''])
  await page.getByLabel('Nome e descrição revelados aos jogadores').check()
  await expect.poll(nomes).toEqual(['Esconderijo'])
  await page.getByLabel('Os jogadores podem ver este mapa').uncheck()
  await expect.poll(() => nuvem.tabela('regioes_dos_jogadores').length).toBe(0)
  expect(erros).toEqual([])
})

test('o jogador vê a cidade liberada e toca numa casa revelada', async ({ page }) => {
  const erros = vigiarErros(page)
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: OUTRO }], membros: [{ campanha_id: 'c1', usuario: EU }] })
  const casa = { x: 500, y: 650, tipo: 'taverna', giro: 0, formato: 'simples', tamanho: 'g', nome: 'O Javali', semente: 1 }
  await page.route(/rest\/v1\/regioes_dos_jogadores/, (rota) =>
    rota.fulfill({ json: [{ mapa_id: 'm1', campanha_id: 'c1', nome: 'Pedravale', dados: { cidade: 1, pecas: [casa] } }] }),
  )
  await page.goto('#/c/c1')
  await page.getByRole('navigation', { name: 'Partes da campanha' }).getByRole('link', { name: 'Mapas' }).click()
  await page.getByRole('link', { name: /Pedravale/ }).click()
  const tela = page.getByRole('img', { name: 'Mapa Pedravale' })
  const q = (await tela.boundingBox())!
  await tela.click({ position: { x: q.width / 2, y: q.height / 2 } })
  await expect(page.getByRole('region', { name: 'O Javali' })).toBeVisible()
  expect(erros).toEqual([])
})

test('no quadriculado a construção e a rua se prendem aos quadrados, e o livre volta ao de antes', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  type Presa = { grade?: boolean; pecas: { x: number; y: number }[]; ruas: { x: number; y: number }[][] }
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: Presa }).dados
  await page.getByRole('button', { name: 'Quadriculado', exact: true }).click()

  await tocar(page, 0.31, 0.29)
  await expect.poll(() => dados().pecas.map((p) => [p.x % 50, p.y % 50])).toEqual([[25, 25]])

  await page.getByRole('button', { name: 'Rua', exact: true }).click()
  const tela = page.getByRole('img', { name: /^Mapa / })
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await page.mouse.move(q.x + q.width * 0.3, q.y + q.height * 0.6)
  await page.mouse.down()
  await page.mouse.move(q.x + q.width * 0.6, q.y + q.height * 0.62, { steps: 8 })
  await page.mouse.move(q.x + q.width * 0.62, q.y + q.height * 0.8, { steps: 8 })
  await page.mouse.up()
  await expect.poll(() => dados().ruas.length).toBe(1)
  expect(dados().ruas[0]!.every((p) => p.x % 50 === 25 && p.y % 50 === 25)).toBe(true)

  await page.getByRole('button', { name: 'Quadriculado', exact: true }).click()
  await abrirOpcoes(page, 'Construir')
  await page.getByRole('group', { name: 'O que construir' }).getByRole('button', { name: 'Casa', exact: true }).click()
  await tocar(page, 0.713, 0.317)
  await expect.poll(() => dados().pecas.length).toBe(2)
  expect(dados().pecas[1]!.x % 50).not.toBe(25)
  expect(dados().grade).toBeUndefined()
  expect(erros).toEqual([])
})

type Toda = {
  grade?: boolean
  pecas: { x: number; y: number; tipo: string; giro: number; telhado?: number | string }[]
  ruas: { x: number; y: number; l?: number }[][]
  muralhas: unknown[]
  portoes?: unknown[]
  torresPostas?: unknown[]
  torresTiradas?: unknown[]
}

/** Arrasta de um ponto a outro do mapa, em frações dele. */
async function arrastar(page: Page, de: [number, number], ate: [number, number]) {
  const tela = page.getByRole('img', { name: /^Mapa / })
  const q = (await tela.boundingBox())!
  await page.mouse.move(q.x + q.width * de[0], q.y + q.height * de[1])
  await page.mouse.down()
  await page.mouse.move(q.x + q.width * ate[0], q.y + q.height * ate[1], { steps: 10 })
  await page.mouse.up()
}

async function cidadeNova(page: Page) {
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  await expect(page.getByRole('img', { name: 'Mapa Cidade 1' })).toBeVisible()
  return () => (nuvem.tabela('mapas')[0] as { dados: Toda }).dados
}

const ferramenta = (page: Page, nome: string) =>
  page.getByRole('group', { name: 'Ferramentas' }).getByRole('button', { name: nome, exact: true }).click()

/** O primeiro toque só escolhe a ferramenta; as opções abrem no toque sobre a que já está escolhida. */
async function abrirOpcoes(page: Page, nome: string) {
  const botao = page.getByRole('group', { name: 'Ferramentas' }).getByRole('button', { name: nome, exact: true })
  if ((await botao.getAttribute('aria-pressed')) !== 'true') await botao.click()
  await botao.click()
}

test('as opções da ferramenta só abrem ao tocar na que já está escolhida', async ({ page }) => {
  await cidadeNova(page)
  const opcoes = page.getByRole('group', { name: 'Muralha, torre e portão' })
  await ferramenta(page, 'Muralha')
  await expect(opcoes).toBeHidden()
  await ferramenta(page, 'Muralha')
  await opcoes.getByRole('button', { name: 'Retângulo' }).click()
  await expect(opcoes).toBeHidden()
  // De outra ferramenta de volta: só escolhe, com a última opção usada.
  await ferramenta(page, 'Rua')
  await ferramenta(page, 'Muralha')
  await expect(opcoes).toBeHidden()
  await ferramenta(page, 'Muralha')
  await expect(opcoes.getByRole('button', { name: 'Retângulo' })).toHaveAttribute('aria-pressed', 'true')
  await ferramenta(page, 'Muralha')
  await expect(opcoes).toBeHidden()
})

for (const visao of ['À mão', 'Normal', 'De cima'])
  for (const grade of [false, true])
    test(`ferramentas no visual ${visao}, ${grade ? 'quadriculado' : 'livre'}`, async ({ page }) => {
      const erros = vigiarErros(page)
      const dados = await cidadeNova(page)
      await abrirAjustes(page)
      await page
        .getByRole('region', { name: /Editor do mapa/ })
        .getByRole('button', { name: visao, exact: true })
        .click()
      if (grade) await ferramenta(page, 'Quadriculado')

      // Constrói, gira nos dois sentidos e arrasta com o Mover.
      await abrirOpcoes(page, 'Construir')
      await page.getByRole('group', { name: 'O que construir' }).getByRole('button', { name: 'Loja' }).click()
      await tocar(page, 0.5, 0.4)
      await expect.poll(() => dados().pecas.length).toBe(1)
      const passo = grade ? 90 : 15
      await page.getByRole('button', { name: 'Girar ↻' }).click()
      await expect.poll(() => dados().pecas[0]!.giro).toBe(passo)
      await page.getByRole('button', { name: 'Girar ↺' }).click()
      await page.getByRole('button', { name: 'Girar ↺' }).click()
      await expect.poll(() => dados().pecas[0]!.giro).toBe(360 - passo)
      const antes = { ...dados().pecas[0]! }
      await ferramenta(page, 'Mover')
      await arrastar(page, [0.5, 0.4], [0.7, 0.25])
      await expect.poll(() => dados().pecas[0]!.x).toBeGreaterThan(antes.x + 100)
      expect(dados().pecas[0]!.y).toBeLessThan(antes.y - 100)

      // Rua larga, e um pedaço do meio apagado.
      await abrirOpcoes(page, 'Rua')
      await page.getByRole('group', { name: 'Grossura da rua' }).getByRole('button', { name: 'Larga' }).click()
      await arrastar(page, [0.3, 0.6], [0.85, 0.6])
      await expect.poll(() => dados().ruas.length).toBe(1)
      expect(dados().ruas[0]![0]!.l).toBe(52)
      await abrirOpcoes(page, 'Apagar')
      await page.getByRole('group', { name: 'Como apagar' }).getByRole('button', { name: 'Por traço' }).click()
      await arrastar(page, [0.45, 0.6], [0.55, 0.6])
      await expect.poll(() => dados().ruas.length).toBe(2)

      // Muralha em retângulo e portão no pano de baixo.
      await abrirOpcoes(page, 'Muralha')
      await page.getByRole('group', { name: 'Muralha, torre e portão' }).getByRole('button', { name: 'Retângulo' }).click()
      await arrastar(page, [0.25, 0.15], [0.8, 0.8])
      await expect.poll(() => dados().muralhas.length).toBe(1)
      await abrirOpcoes(page, 'Muralha')
      await page.getByRole('group', { name: 'Muralha, torre e portão' }).getByRole('button', { name: 'Portão de torres' }).click()
      await tocar(page, 0.5, 0.8)
      await expect.poll(() => dados().portoes?.length).toBe(1)

      // Um toque na torre do canto tira; outro no mesmo lugar põe de volta.
      await abrirOpcoes(page, 'Muralha')
      await page.getByRole('group', { name: 'Muralha, torre e portão' }).getByRole('button', { name: 'Torre', exact: true }).click()
      await tocar(page, 0.25, 0.15)
      await expect.poll(() => dados().torresTiradas?.length).toBe(1)
      await tocar(page, 0.25, 0.15)
      await expect.poll(() => dados().torresPostas?.length).toBe(1)

      await abrirOpcoes(page, 'Rio')
      await page.getByRole('group', { name: 'Grossura do rio' }).getByRole('button', { name: 'Largo' }).click()
      await arrastar(page, [0.3, 0.9], [0.9, 0.9])
      await expect(page.getByRole('status').filter({ hasText: 'Salvo' })).toBeVisible()
      expect(erros).toEqual([])
    })

test('o botão Atalhos lista as teclas, e só existe no computador', async ({ page, isMobile }) => {
  await cidadeNova(page)
  const botao = page.getByRole('button', { name: 'Atalhos', exact: true })
  if (isMobile) return expect(botao).toBeHidden()
  await botao.click()
  await expect(page.getByRole('dialog', { name: 'Atalhos do teclado' })).toContainText('Shift + R')
})

test('atalhos do teclado na cidade, sem disparar ao escrever o nome', async ({ page, isMobile }) => {
  test.skip(isMobile, 'atalhos são do computador')
  const erros = vigiarErros(page)
  const dados = await cidadeNova(page)
  await tocar(page, 0.5, 0.5)
  await expect.poll(() => dados().pecas.length).toBe(1)
  const casa = () => dados().pecas[0]!
  const x = casa().x
  await page.keyboard.press('r')
  await expect.poll(() => casa().giro).toBe(15)
  await page.keyboard.press('Shift+R')
  await expect.poll(() => casa().giro).toBe(0)
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => casa().x).toBe(x + 5)
  await page.keyboard.press('Control+d')
  await expect.poll(() => dados().pecas.length).toBe(2)
  await page.keyboard.press('Delete')
  await expect.poll(() => dados().pecas.length).toBe(1)
  await page.keyboard.press('Control+z')
  await expect.poll(() => dados().pecas.length).toBe(2)
  await page.keyboard.press('Control+y')
  await expect.poll(() => dados().pecas.length).toBe(1)
  await page.keyboard.press('g')
  await expect.poll(() => dados().grade).toBe(true)
  for (const [tecla, nome] of ['Mover', 'Construir', 'Rua', 'Rio', 'Muralha', 'Apagar', 'Árvores'].entries()) {
    await page.keyboard.press(String(tecla + 1))
    await expect(page.getByRole('group', { name: 'Ferramentas' }).getByRole('button', { name: nome, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  }
  // Com o espaço segurado, arrastar não desenha.
  await page.keyboard.press('3')
  await page.keyboard.down(' ')
  await arrastar(page, [0.2, 0.3], [0.6, 0.35])
  await page.keyboard.up(' ')
  await page.keyboard.press('1')
  await tocar(page, (casa().x - 0) / 1000, casa().y / 1300)
  await page.getByRole('button', { name: 'Nome e texto' }).click()
  await page.locator('.regiao__ficha').getByLabel('Nome', { exact: true }).pressSequentially('Rg 123 r')
  await expect.poll(() => (casa() as unknown as { nome: string }).nome).toBe('Rg 123 r')
  expect(casa().giro).toBe(0)
  expect(dados().ruas).toEqual([])
  await page.locator('.regiao__ficha textarea').focus()
  await page.keyboard.press('Delete')
  expect(dados().pecas).toHaveLength(1)
  await page.getByRole('button', { name: 'Fechar a construção' }).click()
  await expect(page.getByRole('region', { name: 'Rg 123 r' })).toBeHidden()
  expect(erros).toEqual([])
})

test('cidade costeira: o mestre escolhe o lado do mar e não constrói na água', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('dialog').locator('label', { hasText: /^Mar/ }).locator('select').selectOption('baixo')
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: Cidade & { mar?: string } }).dados
  await expect(page.getByRole('img', { name: 'Mapa Cidade 1' })).toBeVisible()
  await tocar(page, 0.5, 0.96)
  await expect(page.getByText('Não cabe aí: é mar.')).toBeVisible()
  await abrirAjustes(page)
  await page.getByRole('group', { name: 'Mar' }).getByRole('button', { name: 'Em cima' }).click()
  await expect.poll(() => dados().mar).toBe('cima')
  await expect(page.getByRole('status').filter({ hasText: 'Salvo' })).toBeVisible()
  expect(erros).toEqual([])
})

test('as árvores enchem a área por onde o dedo passa e a borracha tira um pedaço', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  const tela = page.getByRole('img', { name: 'Mapa Cidade 1' })
  await expect(tela).toBeVisible()
  const arvores = () => (nuvem.tabela('mapas')[0] as { dados: { mata?: unknown[] } }).dados.mata?.length ?? 0

  const arvoresNoMenu = page.getByRole('button', { name: 'Árvores', exact: true })
  await arvoresNoMenu.click()
  await arvoresNoMenu.click()
  await page.getByRole('button', { name: 'Outono', exact: true }).click()
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  const riscar = async (y: number) => {
    await page.mouse.move(q.x + q.width * 0.4, q.y + q.height * y)
    await page.mouse.down()
    await page.mouse.move(q.x + q.width * 0.8, q.y + q.height * y, { steps: 8 })
    await page.mouse.up()
  }
  await riscar(0.45)
  await expect.poll(arvores).toBeGreaterThan(40)
  const cheia = arvores()

  // Uma: a árvore avulsa, que depois dá para mover.
  await arvoresNoMenu.click()
  await page.getByRole('button', { name: 'Uma', exact: true }).click()
  await tocar(page, 0.6, 0.8)
  const pecas = () => (nuvem.tabela('mapas')[0] as { dados: Cidade }).dados.pecas
  await expect.poll(() => pecas().map((x) => `${x.tipo} ${x.formato}`)).toEqual(['arvore outono'])
  expect(arvores()).toBe(cheia)
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(() => pecas().length).toBe(0)

  await page.getByRole('button', { name: 'Apagar', exact: true }).click()
  await tocar(page, 0.6, 0.45)
  await expect.poll(arvores).toBeLessThan(cheia)
  expect(arvores()).toBeGreaterThan(cheia - 20)

  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect.poll(arvores).toBe(cheia)
  expect(erros).toEqual([])
})

test('a vista Realista guarda o ângulo e desenha com as texturas', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Gerar', exact: true }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: Cidade & { deCima?: boolean } }).dados
  await expect(page.getByRole('img', { name: 'Mapa Cidade 1' })).toBeVisible()
  await abrirAjustes(page)
  const textura = page.waitForResponse((r) => /telhado.*\.jpg/.test(r.url()) && r.ok())
  await page.getByRole('button', { name: 'Realista', exact: true }).click()
  await textura
  await expect.poll(() => dados().visao).toBe('escuro')
  await page.getByRole('button', { name: 'De cima', exact: true }).click()
  await expect.poll(() => dados().deCima).toBe(true)
  expect(erros).toEqual([])
})

test('no Realista, a taverna alta vem em 3D e dá para ver a cidade de noite', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Gerar', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Mapa Cidade 1' })).toBeVisible()
  await abrirAjustes(page)
  // A hora vale no Normal e no Realista; o desenho à mão não anoitece.
  const visual = page.getByRole('group', { name: 'Visual' })
  await expect(page.getByRole('button', { name: 'Noite', exact: true })).toBeVisible()
  await visual.getByRole('button', { name: 'À mão', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Noite', exact: true })).toBeHidden()
  const taverna = page.waitForResponse((r) => /realista\/taverna\/frente-\d+-dia\.webp/.test(r.url()) && r.ok())
  await page.getByRole('button', { name: 'Realista', exact: true }).click()
  await taverna
  const pixels = () => page.getByRole('img', { name: 'Mapa Cidade 1' }).evaluate((c) => (c as HTMLCanvasElement).toDataURL())
  const deDia = await pixels()
  await page.getByRole('button', { name: 'Noite', exact: true }).click()
  // O desenhista faz a cidade de noite fora da tela principal: em máquina lenta passa dos 5 s de sempre.
  await expect.poll(pixels, { timeout: 30_000 }).not.toBe(deDia)
  // A hora é só para olhar: nada muda no mapa guardado.
  expect(JSON.stringify((nuvem.tabela('mapas')[0] as { dados: Cidade }).dados)).not.toContain('noite')
  expect(erros).toEqual([])
})

test('o poste tem uma caixa só, Luz acesa, que vale de dia e de noite', async ({ page }) => {
  const erros = vigiarErros(page)
  const dados = await cidadeNova(page)
  await abrirOpcoes(page, 'Construir')
  await page.getByRole('group', { name: 'O que construir' }).getByRole('button', { name: 'Poste de luz' }).click()
  await tocar(page, 0.5, 0.4)
  await expect.poll(() => dados().pecas.length).toBe(1)
  const poste = () => dados().pecas[0] as { apagado?: boolean }
  await editar(page)
  const luz = page.getByRole('checkbox', { name: 'Luz acesa' })
  await expect(luz).toBeChecked()
  await luz.uncheck()
  await expect.poll(() => poste().apagado).toBe(true)
  await page.getByRole('button', { name: 'Fechar a construção' }).click()
  await abrirAjustes(page)
  await page.getByRole('button', { name: 'Realista', exact: true }).click()
  await page.getByRole('button', { name: 'Noite', exact: true }).click()
  await ferramenta(page, 'Mover')
  await tocar(page, 0.5, 0.4)
  await editar(page)
  await expect(luz).not.toBeChecked()
  await luz.check()
  await expect.poll(() => poste().apagado).toBeUndefined()
  expect(erros).toEqual([])
})

test('dá para girar antes de pôr: a peça entra no giro escolhido', async ({ page }) => {
  const erros = vigiarErros(page)
  const dados = await cidadeNova(page)
  await abrirOpcoes(page, 'Construir')
  await page.getByRole('group', { name: 'O que construir' }).getByRole('button', { name: 'Taverna' }).click()
  await page.keyboard.press('r')
  await page.getByRole('button', { name: 'Girar ↻' }).click()
  await expect(page.getByText('A próxima entra girada em 30°')).toBeVisible()
  await tocar(page, 0.5, 0.4)
  await expect.poll(() => (dados().pecas[0] as { giro?: number } | undefined)?.giro).toBe(30)
  expect(erros).toEqual([])
})

test('no quadriculado a taverna em 3D gira em oito direções', async ({ page }) => {
  const erros = vigiarErros(page)
  const dados = await cidadeNova(page)
  await page.getByRole('button', { name: 'Quadriculado', exact: true }).click()
  await abrirOpcoes(page, 'Construir')
  await page.getByRole('group', { name: 'O que construir' }).getByRole('button', { name: 'Taverna' }).click()
  await page.keyboard.press('r')
  await expect(page.getByText('A próxima entra girada em 45°')).toBeVisible()
  await tocar(page, 0.5, 0.4)
  await expect.poll(() => (dados().pecas[0] as { giro?: number } | undefined)?.giro).toBe(45)
  expect(erros).toEqual([])
})

test('no Realista, o templo é a Capela em 3D e gira de 45 em 45', async ({ page }) => {
  const erros = vigiarErros(page)
  const dados = await cidadeNova(page)
  await abrirAjustes(page)
  await page.getByRole('button', { name: 'Realista', exact: true }).click()
  await abrirOpcoes(page, 'Construir')
  const capela = page.waitForResponse((r) => /realista\/templo\/frente-45-dia\.webp/.test(r.url()) && r.ok())
  await page.getByRole('group', { name: 'O que construir' }).getByRole('button', { name: 'Templo' }).click()
  await page.keyboard.press('r')
  await expect(page.getByText('A próxima entra girada em 45°')).toBeVisible()
  await tocar(page, 0.5, 0.4)
  await capela
  await expect.poll(() => (dados().pecas[0] as { giro?: number } | undefined)?.giro).toBe(45)
  await editar(page)
  await expect(page.getByRole('button', { name: 'Capela', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(erros).toEqual([])
})

test('de perto, a parte à vista do mapa de cidade é redesenhada com mais pixels', async ({ page }) => {
  const erros = vigiarErros(page)
  await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Gerar', exact: true }).click()
  const mapa = page.getByRole('img', { name: 'Mapa Cidade 1' })
  const lupa = page.locator('.cidade__lupa')
  await expect(mapa).toBeVisible()
  await expect(lupa).toBeHidden()
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Aumentar o zoom' }).click()
  await expect(lupa).toBeVisible()
  // Pixels do canvas por pixel da página: o pedaço tem de ganhar do mapa esticado.
  const nitidez = (c: Element) => (c as HTMLCanvasElement).width / c.getBoundingClientRect().width
  expect(await lupa.evaluate(nitidez)).toBeGreaterThan(await mapa.evaluate(nitidez))
  expect(erros).toEqual([])
})

test('arrastar uma construção só redesenha o mapa quando ela é solta', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  const pecas = () => (nuvem.tabela('mapas')[0] as { dados: { pecas: { x: number; y: number }[] } }).dados.pecas
  await tocar(page, 0.5, 0.5)
  await expect.poll(() => pecas().length).toBe(1)
  const antes = { ...pecas()[0]! }
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Salvo' })).toBeVisible()

  const tela = page.getByRole('img', { name: /^Mapa / })
  const q = (await tela.boundingBox())!
  const imagem = () => tela.evaluate((c: HTMLCanvasElement) => c.toDataURL())
  const desenho = await imagem()
  await page.mouse.move(q.x + q.width * 0.5, q.y + q.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(q.x + q.width * 0.7, q.y + q.height * 0.6, { steps: 8 })
  // No meio do arrasto a construção está na tela dela, e o mapa continua como estava.
  await expect(page.locator('.cidade__levada')).toBeVisible()
  await expect.poll(() => page.locator('.cidade__levada').evaluate((e) => e.style.translate)).not.toBe('')
  expect(await imagem()).toBe(desenho)
  expect(pecas()[0]).toEqual(antes)

  await page.mouse.up()
  await expect(page.locator('.cidade__levada')).toHaveCount(0)
  await expect.poll(() => pecas()[0]!.x).toBeGreaterThan(antes.x + 100)
  await expect.poll(imagem).not.toBe(desenho)

  // Ao soltar só os lugares que mudaram são refeitos: tem de ficar igual ao mapa desenhado inteiro.
  await tela.evaluate((c: HTMLCanvasElement) => {
    ;(window as unknown as { solto: ImageData }).solto = c.getContext('2d')!.getImageData(0, 0, c.width, c.height)
  })
  // Ligar e desligar o quadriculado redesenha tudo e volta ao mesmo mapa.
  const grade = page.getByRole('button', { name: 'Quadriculado' })
  await grade.click()
  await expect.poll(imagem).not.toBe(desenho)
  await expect(grade).toHaveAttribute('aria-pressed', 'true')
  await grade.click()
  await expect(grade).toHaveAttribute('aria-pressed', 'false')
  await expect
    .poll(() =>
      tela.evaluate((c: HTMLCanvasElement) => {
        const a = (window as unknown as { solto: ImageData }).solto.data
        const b = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
        let diferentes = 0
        for (let i = 0; i < a.length; i += 4)
          if (Math.max(Math.abs(a[i]! - b[i]!), Math.abs(a[i + 1]! - b[i + 1]!), Math.abs(a[i + 2]! - b[i + 2]!)) > 12) diferentes++
        return diferentes
      }),
    )
    .toBeLessThan(20)
  expect(erros).toEqual([])
})

test('no Realista, o chão depois de soltar é o mesmo de abrir o mapa de novo', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  const casa = { tipo: 'casa', giro: 0, formato: 'simples', tamanho: 'm', nome: '', semente: 3 }
  nuvem.tabela('mapas').push({
    id: 'm1',
    campanha_id: 'c1',
    nome: 'Vau',
    dados: { cidade: 1, visao: 'escuro', ruas: [], rios: [], muralhas: [], pecas: [{ ...casa, x: 400, y: 600 }] },
    criado_em: '2026-12-01',
  })
  const pecas = () => (nuvem.tabela('mapas')[0] as { dados: { pecas: { x: number }[] } }).dados.pecas
  await page.goto('#/c/c1/mapas/m1')
  const tela = page.getByRole('img', { name: 'Mapa Vau' })
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  const imagem = () => tela.evaluate((c: HTMLCanvasElement) => c.toDataURL())
  // As texturas chegam depois do primeiro desenho: espera o mapa parar de mudar.
  const parado = async () => {
    let antes = ''
    await expect
      .poll(
        async () => {
          const agora = await imagem()
          const igual = agora === antes
          antes = agora
          return igual
        },
        { intervals: [700] },
      )
      .toBe(true)
    return antes
  }
  await parado()
  const q = (await tela.boundingBox())!
  await page.mouse.move(q.x + q.width * 0.4, q.y + (q.height * 600) / 1300)
  await page.mouse.down()
  await page.mouse.move(q.x + q.width * 0.6, q.y + q.height * 0.6, { steps: 8 })
  await page.mouse.up()
  await expect.poll(() => pecas()[0]!.x).toBeGreaterThan(500)
  // Solta a construção, para o contorno de escolhida sair.
  await tela.click({ position: { x: q.width * 0.85, y: q.height * 0.8 } })
  await expect(page.locator('.cidade__levada')).toHaveCount(0)
  const solto = await parado()

  await page.reload()
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  await parado()
  const diferentes = await tela.evaluate(async (c: HTMLCanvasElement, url) => {
    const i = new Image()
    i.src = url
    await i.decode()
    const o = document.createElement('canvas')
    o.width = c.width
    o.height = c.height
    const g = o.getContext('2d')!
    g.drawImage(i, 0, 0)
    const a = g.getImageData(0, 0, c.width, c.height).data
    const b = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let k = 0; k < a.length; k += 4)
      if (Math.max(Math.abs(a[k]! - b[k]!), Math.abs(a[k + 1]! - b[k + 1]!), Math.abs(a[k + 2]! - b[k + 2]!)) > 12) n++
    return n
  }, solto)
  expect(diferentes).toBeLessThan(50)
  expect(erros).toEqual([])
})

test('girar e soltar são desenhados fora da tela principal, sem o desenhista falhar', async ({ page }) => {
  const falhas: string[] = []
  page.on('console', (m) => m.text().includes('desenhista do mapa falhou') && falhas.push(m.text()))
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  const casa = { tipo: 'casa', giro: 0, formato: 'simples', tamanho: 'm', nome: '', semente: 3 }
  nuvem.tabela('mapas').push({
    id: 'm1',
    campanha_id: 'c1',
    nome: 'Vau',
    dados: { cidade: 1, visao: 'escuro', ruas: [], rios: [], muralhas: [], pecas: [{ ...casa, x: 400, y: 600 }] },
    criado_em: '2026-12-01',
  })
  await page.goto('#/c/c1/mapas/m1')
  const tela = page.getByRole('img', { name: 'Mapa Vau' })
  await page.getByRole('button', { name: 'Mover', exact: true }).click()
  await tela.scrollIntoViewIfNeeded()
  const q = (await tela.boundingBox())!
  await page.mouse.click(q.x + q.width * 0.4, q.y + (q.height * 600) / 1300)
  const imagem = () => tela.evaluate((c: HTMLCanvasElement) => c.toDataURL())
  // Três giros, esperando cada um: o segundo e o terceiro repintam só o pedaço dentro do desenhista.
  for (let i = 0; i < 3; i++) {
    const antes = await imagem()
    await page.keyboard.press('r')
    await expect.poll(async () => (await imagem()) !== antes).toBe(true)
    await expect(page.locator('.cidade__levada')).toHaveCount(0)
  }
  expect(falhas).toEqual([])
})

test('o mestre digita a quantidade e muda de 1 em 1 ao criar a cidade, e escolhe como vão os nomes', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  const casas = page.getByRole('textbox', { name: 'Quantidade de casas' })
  await casas.fill('23')
  await page.getByRole('button', { name: 'Mais casas' }).click()
  await expect(casas).toHaveValue('24')
  const arvores = page.getByRole('textbox', { name: 'Quantidade de árvores' })
  await arvores.fill('999')
  await expect(arvores).toHaveValue('150')
  await page.getByRole('button', { name: 'Menos árvores' }).click()
  await expect(arvores).toHaveValue('149')
  await page.getByRole('button', { name: 'Gerar', exact: true }).click()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: Cidade & { nomes?: string; gerada?: { quantas?: Record<string, number> } } }).dados
  await expect.poll(() => dados()?.gerada?.quantas).toMatchObject({ casa: 24, arvore: 149 })

  await abrirAjustes(page)
  const nomes = page.getByRole('group', { name: 'Nomes' })
  await expect(nomes.getByRole('button', { name: 'Arrumados' })).toHaveAttribute('aria-pressed', 'true')
  await nomes.getByRole('button', { name: 'Números' }).click()
  await expect.poll(() => dados().nomes).toBe('numeros')
  await expect(page.getByRole('list', { name: 'Lugares do mapa' }).getByRole('button').first()).toContainText('1.')
  await nomes.getByRole('button', { name: 'Ao aproximar' }).click()
  await expect.poll(() => dados().nomes).toBe('zoom')
  await expect(page.getByRole('list', { name: 'Lugares do mapa' })).toHaveCount(0)
  await nomes.getByRole('button', { name: 'Arrumados' }).click()
  await expect.poll(() => dados().nomes).toBeUndefined()
  expect(erros).toEqual([])
})

test('posta a construção, a prévia sai e o mapa volta para Mover', async ({ page }) => {
  const erros = vigiarErros(page)
  const dados = await cidadeNova(page)
  await tocar(page, 0.5, 0.4)
  await expect.poll(() => dados().pecas.length).toBe(1)
  await expect(page.getByRole('group', { name: 'Ferramentas' }).getByRole('button', { name: 'Mover', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await tocar(page, 0.8, 0.8)
  await expect(page.locator('.cidade__previa')).toHaveCount(0)
  await page.waitForTimeout(900)
  expect(dados().pecas).toHaveLength(1)
  expect(erros).toEqual([])
})

test('o risco de prévia sai da tela quando o rio e a rua aparecem no mapa', async ({ page }) => {
  const erros = vigiarErros(page)
  const nuvem = await ligarNuvem(page, { campanhas: [{ id: 'c1', nome: 'Mesa', mestre: EU }] })
  await page.goto('#/c/c1/mapas')
  await page.getByRole('button', { name: 'Nova cidade' }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  const tela = page.getByRole('img', { name: 'Mapa Cidade 1' })
  await expect(tela).toBeVisible()
  const dados = () => (nuvem.tabela('mapas')[0] as { dados: { ruas: unknown[]; rios: unknown[] } }).dados
  const riscar = async (y: number) => {
    await tela.scrollIntoViewIfNeeded()
    const q = (await tela.boundingBox())!
    await page.mouse.move(q.x + q.width * 0.45, q.y + q.height * y)
    await page.mouse.down()
    await page.mouse.move(q.x + q.width * 0.65, q.y + q.height * (y + 0.05), { steps: 5 })
    await page.mouse.move(q.x + q.width * 0.9, q.y + q.height * y, { steps: 5 })
    await page.mouse.up()
  }
  for (const [nome, chave, y] of [
    ['Rio', 'rios', 0.3],
    ['Rua', 'ruas', 0.5],
  ] as const) {
    await page.getByRole('button', { name: nome, exact: true }).click()
    await riscar(y)
    await expect.poll(() => dados()[chave].length).toBe(1)
    await expect(page.locator('.regiao__risco')).toHaveCount(0)
  }
  expect(erros).toEqual([])
})
