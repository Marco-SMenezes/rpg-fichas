import { expect, test, type Page } from '@playwright/test'
import { guardarPersonagensDoMestre, personagemDoMestre } from './fichas'
import { ligarNuvem } from './nuvem-simulada'

const aba = (page: Page, nome: string) =>
  page.getByRole('navigation', { name: 'Seção do personagem' }).getByRole('button', { name: nome, exact: true }).click()

test.beforeEach(async ({ page }) => {
  await ligarNuvem(page, { logado: false })
})

test('criar um personagem: o papel é o primeiro campo e vem Inimigo', async ({ page }) => {
  await page.goto('#/meus-personagens')
  await page.getByRole('button', { name: 'Em branco' }).click()

  const identidade = page.locator('section.bloco', { has: page.getByRole('heading', { name: 'Identidade' }) })
  const papel = identidade.getByRole('group', { name: 'Papel' })
  await expect(papel).toBeVisible()
  // O grupo do papel vem antes de qualquer outro campo da seção.
  const primeiro = identidade.locator('> *').nth(1)
  await expect(primeiro.getByRole('group', { name: 'Papel' })).toBeVisible()
  await expect(papel.getByRole('button', { name: 'Inimigo' })).toHaveAttribute('aria-pressed', 'true')

  await papel.getByRole('button', { name: 'Aliado' }).click()
  await expect(papel.getByRole('button', { name: 'Aliado' })).toHaveAttribute('aria-pressed', 'true')
  await expect(identidade.getByText('a mesa vê a vida dele')).toBeVisible()

  await identidade.getByLabel('Nome', { exact: true }).fill('Capitã Lia')
  await page
    .getByRole('link', { name: 'Voltar' })
    .click()
    .catch(() => page.goBack())
  await page.goto('#/meus-personagens')
  const item = page.locator('li.bestiario__item', { hasText: 'Capitã Lia' })
  await expect(item).toBeVisible()
  await expect(item.getByText('Aliado', { exact: true })).toBeVisible()
})

test('a lista mostra a etiqueta de cada papel', async ({ page }) => {
  await guardarPersonagensDoMestre(page, [
    personagemDoMestre('Orc Chefe', 'inimigo'),
    personagemDoMestre('Capitã Lia', 'aliado'),
    personagemDoMestre('Mercador Bram', 'npc'),
  ])
  await page.goto('#/meus-personagens')
  await expect(page.locator('li.bestiario__item', { hasText: 'Orc Chefe' }).locator('.etiqueta--inimigo')).toHaveText('Inimigo')
  await expect(page.locator('li.bestiario__item', { hasText: 'Capitã Lia' }).locator('.etiqueta--aliado')).toHaveText('Aliado')
  await expect(page.locator('li.bestiario__item', { hasText: 'Mercador Bram' }).locator('.etiqueta').first()).toHaveText('NPC')
})

test('a aba tem os botões de criar e a mensagem de lista vazia', async ({ page }) => {
  await page.goto('#/meus-personagens')
  await expect(page.getByRole('heading', { name: 'Elenco' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Criar rápido' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Em branco' })).toBeVisible()
  await page.getByRole('button', { name: 'Mais ações do elenco', exact: true }).click()
  for (const item of ['Importar', 'Exportar', 'Bestiário SRD']) await expect(page.getByRole('menuitem', { name: item })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Você ainda não tem personagens próprios.')).toBeVisible()
})

test('criar rápido: papel e modelo escolhidos viram um personagem pronto', async ({ page }) => {
  await page.goto('#/meus-personagens')
  await page.getByRole('button', { name: 'Criar rápido' }).click()
  const janela = page.getByRole('dialog', { name: 'Criar rápido' })
  await janela.getByRole('button', { name: 'Aliado' }).click()
  await janela.getByLabel('Modelo').selectOption({ label: 'Guarda · ND 1/8' })
  await janela.getByRole('button', { name: 'Criar', exact: true }).click()

  await expect(page).toHaveURL(/#\/monstro\//)
  await expect(page.getByRole('group', { name: 'Papel' }).getByRole('button', { name: 'Aliado' })).toHaveAttribute('aria-pressed', 'true')
  await aba(page, 'Combate')
  await expect(page.getByLabel('Classe de Armadura')).toHaveValue('16')

  await page.goto('#/meus-personagens')
  await expect(page.locator('li.bestiario__item .etiqueta--aliado')).toHaveCount(1)
})

test('criar rápido: tudo aleatório cria um personagem com personalidade', async ({ page }) => {
  await page.goto('#/meus-personagens')
  await page.getByRole('button', { name: 'Criar rápido' }).click()
  await page.getByRole('dialog', { name: 'Criar rápido' }).getByRole('button', { name: 'Tudo aleatório' }).click()
  await expect(page).toHaveURL(/#\/monstro\//)
  // Nenhum campo fica com o texto genérico do modelo ("qualquer raça", "qualquer tendência", "um idioma qualquer").
  for (const campo of ['Raça', 'Tendência']) await expect(page.getByRole('combobox', { name: campo, exact: true })).not.toHaveValue(/qualquer/)
  await aba(page, 'Detalhes')
  await expect(page.getByLabel('Idiomas', { exact: true })).not.toHaveValue(/qualquer|quaisquer/)
  await aba(page, 'Geral')
  await expect(page.getByRole('textbox', { name: 'Personalidade', exact: true })).not.toHaveValue('')
})

test('no editor, sortear nome troca o nome', async ({ page }) => {
  await guardarPersonagensDoMestre(page, [personagemDoMestre('Fulano', 'npc')])
  await page.goto('#/meus-personagens')
  await page.locator('li.bestiario__item', { hasText: 'Fulano' }).getByRole('link', { name: 'Editar' }).click()
  await page.getByRole('button', { name: 'Sortear nome', exact: true }).click()
  await expect(page.getByLabel('Nome', { exact: true })).not.toHaveValue('Fulano')
})

test('no editor, classe com nível e raça só com sub-raça aparecem nas listas', async ({ page }) => {
  await guardarPersonagensDoMestre(page, [personagemDoMestre('Rosa', 'npc', { classe: 'Bruxo 3 (O Gênio)', subtipo: 'alto elfo' })])
  await page.goto('#/meus-personagens')
  await page.locator('li.bestiario__item', { hasText: 'Rosa' }).getByRole('link', { name: 'Editar' }).click()
  await expect(page.getByRole('combobox', { name: 'Classe', exact: true })).toHaveValue('Bruxo')
  await expect(page.getByRole('combobox', { name: 'Nível', exact: true })).toHaveValue('3')
  await expect(page.getByRole('combobox', { name: 'Subclasse', exact: true })).toHaveValue('O Gênio')
  await expect(page.getByRole('combobox', { name: 'Raça', exact: true })).toHaveValue('elfo')
  await expect(page.getByRole('combobox', { name: 'Sub-raça', exact: true })).toHaveValue('alto elfo')
  await page.getByRole('combobox', { name: 'Nível', exact: true }).selectOption('5')
  await expect(page.getByRole('combobox', { name: 'Subclasse', exact: true })).toHaveValue('O Gênio')
})

test('o Bestiário mostra só o SRD e aponta para a aba dos personagens', async ({ page }) => {
  await page.goto('#/bestiario')
  await expect(page.getByRole('button', { name: /Elenco \(/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Elenco' })).toBeVisible()
})

test('editor: rolar vida, perícias legíveis, sortear personalidade junto dos traços e nome sem sobrenome', async ({ page }) => {
  await page.goto('#/meus-personagens')
  await page.getByRole('button', { name: 'Criar rápido' }).click()
  const janela = page.getByRole('dialog', { name: 'Criar rápido' })
  await janela.getByLabel('Modelo').selectOption({ label: 'Mago · ND 6' })
  await janela.getByLabel('Com sobrenome').uncheck()
  await janela.getByRole('button', { name: 'Criar', exact: true }).click()

  // Nome só com o primeiro nome; CA e origem da CA do mago batem.
  await expect(page.getByLabel('Nome', { exact: true })).not.toHaveValue(/ /)
  await aba(page, 'Combate')
  await expect(page.getByLabel('Classe de Armadura')).toHaveValue('15')
  await expect(page.getByLabel('Origem da CA')).toHaveValue('armadura arcana')

  // O nome da perícia aparece inteiro (o campo não fica espremido pelo bônus).
  await aba(page, 'Detalhes')
  const nomePericia = page.getByLabel('Perícia 1')
  await expect(nomePericia).not.toHaveValue('')
  expect((await nomePericia.boundingBox())!.width).toBeGreaterThan(120)

  // Rolar vida muda os pontos de vida segundo os dados (9d8: de 9 a 72).
  await aba(page, 'Combate')
  await page.getByRole('button', { name: 'Rolar vida' }).click()
  const pv = Number(await page.getByLabel('Pontos de vida (média)').inputValue())
  expect(pv).toBeGreaterThanOrEqual(9)
  expect(pv).toBeLessThanOrEqual(72)

  // O botão de sortear personalidade fica na seção dos traços.
  await aba(page, 'Geral')
  await page.getByRole('button', { name: 'Sortear personalidade' }).click()
  await expect(page.getByRole('textbox', { name: 'Personalidade', exact: true })).not.toHaveValue('')
})

test('NPC tem raça e classe em listas prontas; inimigo tem subtipo e não tem classe; tendência é lista', async ({ page }) => {
  await page.goto('#/meus-personagens')
  await page.getByRole('button', { name: 'Criar rápido' }).click()
  const janela = page.getByRole('dialog', { name: 'Criar rápido' })
  await janela.getByLabel('Modelo').selectOption({ label: 'Mago · ND 6' })
  await janela.getByRole('button', { name: 'Criar', exact: true }).click()

  await expect(page.getByRole('combobox', { name: 'Classe', exact: true })).toHaveValue('Mago')
  await page.getByRole('combobox', { name: 'Raça', exact: true }).selectOption('tiefling')
  await expect(page.getByRole('combobox', { name: 'Raça', exact: true }).locator('option', { hasText: 'anão da colina' })).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Raça', exact: true }).selectOption('anão')
  await page.getByRole('combobox', { name: 'Sub-raça', exact: true }).selectOption('anão da colina')
  await expect(page.getByText('Ocupa 1,5 m de lado (1 quadrado)').first()).toBeVisible()
  await page.getByRole('combobox', { name: 'Raça', exact: true }).selectOption('tiefling')
  await expect(page.getByRole('combobox', { name: 'Sub-raça', exact: true })).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Tendência', exact: true }).selectOption('caótico e bom')
  await page.getByRole('combobox', { name: 'Classe', exact: true }).selectOption('Bruxo')
  for (const c of ['tamanho', 'tipo', 'raça', 'classe', 'tendência']) await page.getByRole('button', { name: `Sortear ${c}`, exact: true }).click()
  await page.getByRole('combobox', { name: 'Raça', exact: true }).selectOption('tiefling')
  await page.getByRole('combobox', { name: 'Classe', exact: true }).selectOption('Bruxo')
  await page.getByRole('combobox', { name: 'Tendência', exact: true }).selectOption('caótico e bom')
  await expect(page.locator('.editor-monstro__previa')).toHaveCount(0)
  // O resumo aparece na lista, ao abrir o personagem.
  await page.goto('#/meus-personagens')
  await page.locator('li.bestiario__item').first().getByRole('button').first().click()
  await expect(page.locator('.bestiario__bloco')).toContainText('(tiefling), bruxo, caótico e bom')
  await page.locator('li.bestiario__item').first().getByRole('link', { name: 'Editar' }).click()

  await page.getByRole('group', { name: 'Papel' }).getByRole('button', { name: 'Inimigo' }).click()
  await expect(page.getByRole('combobox', { name: 'Classe', exact: true })).toHaveValue('Bruxo')
  await expect(page.getByRole('combobox', { name: 'Raça', exact: true })).toHaveValue('tiefling')
  await expect(page.getByRole('button', { name: 'Sortear nome e sobrenome' })).toBeVisible()
  await page.getByRole('button', { name: 'Detalhes', exact: true }).click()
  await page.getByRole('button', { name: 'Sortear imunidades a condições' }).click()
  await expect(page.getByLabel('Imunidades a condições', { exact: true })).not.toHaveValue('')
  await page.getByRole('button', { name: 'Sortear idiomas' }).click()
  await expect(page.getByLabel('Idiomas', { exact: true })).toHaveValue(/Comum/)
})

test('editor: sortear cada traço sozinho, rolar atributos, sortear resistências e aba Resumo', async ({ page }) => {
  await guardarPersonagensDoMestre(page, [personagemDoMestre('Fulano', 'npc')])
  await page.goto('#/meus-personagens')
  await page.locator('li.bestiario__item', { hasText: 'Fulano' }).getByRole('link', { name: 'Editar' }).click()

  // Cada um sorteia sozinho: sortear a aparência não mexe na personalidade nem no objetivo.
  const campo = (nome: string) => page.getByRole('textbox', { name: nome, exact: true })
  await aba(page, 'Geral')
  await page.getByRole('button', { name: 'Sortear personalidade' }).click()
  await page.getByRole('button', { name: 'Sortear objetivo' }).click()
  const personalidade = await campo('Personalidade').inputValue()
  const objetivo = await campo('Objetivo').inputValue()
  await page.getByRole('button', { name: 'Sortear aparência' }).click()
  await expect(campo('Aparência')).not.toHaveValue('')
  await expect(campo('Personalidade')).toHaveValue(personalidade)
  await expect(campo('Objetivo')).toHaveValue(objetivo)
  // Dá para escrever à mão, e apagar tira o traço.
  await campo('Objetivo').fill('Vingar o irmão')
  await aba(page, 'Resumo')
  await expect(page.locator('.editor-monstro__aba--resumo')).toContainText('Vingar o irmão')

  // Traços e ações não repete a história e os itens vêm recolhidos; tocar no nome abre.
  await aba(page, 'Traços e ações')
  await expect(page.locator('.editor-monstro__aba:not([hidden])').getByText('Personalidade', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Adicionar' }).first().click()
  await expect(page.getByLabel(/^Traços: nome/)).toBeVisible()

  // Atributos: rolar todos ou um só.
  await aba(page, 'Combate')
  await page.getByRole('button', { name: /Rolar atributos/ }).click()
  for (const a of ['Força', 'Destreza', 'Constituição', 'Inteligência', 'Sabedoria', 'Carisma']) {
    const v = Number(await page.getByRole('textbox', { name: a, exact: true }).inputValue())
    expect(v).toBeGreaterThanOrEqual(3)
    expect(v).toBeLessThanOrEqual(18)
  }

  // Resistências e vulnerabilidades sorteiam tipos de dano.
  await aba(page, 'Detalhes')
  await page.getByRole('button', { name: 'Sortear resistências' }).click()
  await expect(page.getByLabel('Resistências', { exact: true })).not.toHaveValue('')
  await page.getByRole('button', { name: 'Sortear vulnerabilidades' }).click()
  await expect(page.getByLabel('Vulnerabilidades', { exact: true })).not.toHaveValue('')

  // O resumo é a última aba e mostra o bloco do personagem.
  await aba(page, 'Resumo')
  await expect(page.locator('.editor-monstro__aba--resumo')).toContainText('Fulano')
  await expect(page.locator('.editor-monstro__aba--resumo')).toContainText('Classe de Armadura')
})

test('criar rápido por raça, classe e nível: ficha pelo motor, ND igual ao nível e refazer', async ({ page }) => {
  await page.goto('#/meus-personagens')
  await page.getByRole('button', { name: 'Criar rápido' }).click()
  const janela = page.getByRole('dialog', { name: 'Criar rápido' })
  await janela.getByRole('group', { name: 'Papel' }).getByRole('button', { name: 'Aliado' }).click()
  await janela.getByRole('button', { name: 'Raça, classe e nível' }).click()
  // Raça fixa: a sorteada pode ser o alto elfo, que tem Conjuração mesmo depois de virar bárbaro.
  await janela.getByLabel('Raça', { exact: true }).selectOption('humano')
  await janela.getByLabel('Classe', { exact: true }).selectOption('mago')
  await janela.getByLabel('Nível (1 a 20)').fill('5')
  await janela.getByLabel('Nome (deixe vazio para sortear)').fill('Selene')
  await janela.getByRole('button', { name: 'Criar', exact: true }).click()

  await expect(page).toHaveURL(/#\/monstro\//)
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Selene')
  await expect(page.getByRole('combobox', { name: 'Classe', exact: true })).toHaveValue('Mago')
  await expect(page.getByRole('combobox', { name: 'Nível', exact: true })).toHaveValue('5')
  await expect(page.getByRole('group', { name: 'Papel' }).getByRole('button', { name: 'Aliado' })).toHaveAttribute('aria-pressed', 'true')

  await aba(page, 'Detalhes')
  await expect(page.getByLabel('Nível de desafio')).toContainText('5')
  await aba(page, 'Traços e ações')
  await page.locator('summary', { hasText: /^Conjuração$/ }).click()
  await expect(page.getByLabel('Traços: texto de Conjuração', { exact: true })).toHaveValue(/CD \d+/)

  // Refazer pelo motor mantém o nome e o papel e pede confirmação.
  await aba(page, 'Geral')
  await page.getByRole('button', { name: 'Refazer pelo motor' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Refazer' }).click()
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Selene')

  // Trocar a classe avisa que o resto ficou para trás; atualizar leva a ficha inteira junto.
  await expect(page.getByRole('button', { name: 'Atualizar ficha' })).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Classe', exact: true }).selectOption('Bárbaro')
  await expect(page.getByRole('combobox', { name: 'Nível', exact: true })).toHaveValue('5')
  await page.getByRole('button', { name: 'Atualizar ficha' }).click()
  await expect(page.getByRole('button', { name: 'Atualizar ficha' })).toHaveCount(0)
  await aba(page, 'Traços e ações')
  await expect(page.locator('summary', { hasText: /^Conjuração$/ })).toHaveCount(0)
})

test('criar rápido por raça, classe e nível: tudo aleatório gera um personagem completo', async ({ page }) => {
  await page.goto('#/meus-personagens')
  await page.getByRole('button', { name: 'Criar rápido' }).click()
  const janela = page.getByRole('dialog', { name: 'Criar rápido' })
  await janela.getByRole('button', { name: 'Raça, classe e nível' }).click()
  await janela.getByRole('button', { name: 'Tudo aleatório' }).click()
  await expect(page).toHaveURL(/#\/monstro\//)
  await aba(page, 'Combate')
  expect(Number(await page.getByLabel('Pontos de vida (média)').inputValue())).toBeGreaterThan(0)
  await aba(page, 'Resumo')
  await expect(page.locator('.editor-monstro__aba--resumo')).toContainText('Classe de Armadura')
})
