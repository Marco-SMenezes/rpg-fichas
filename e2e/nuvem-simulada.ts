/**
 * Supabase de mentira para os testes no navegador. Atende às chamadas REST
 * (tabelas e rpc) e de login em memória, por página. O realtime fica mudo.
 * Nada aqui chega ao projeto de verdade.
 */
import type { Page, Route } from '@playwright/test'

type Linha = Record<string, unknown>

export const EU = '00000000-0000-0000-0000-00000000000a'
export const OUTRO = '00000000-0000-0000-0000-00000000000b'
const PROJETO = 'msvdwmrpzgyexjmcxsje'
const EMAIL = 'mestre@exemplo.com'

export interface OpcoesDaNuvem {
  /** Começa com a sessão aberta. Padrão: true. */
  logado?: boolean
  /** Conta aprovada pelo dono do Tomo. Padrão: true. */
  aprovado?: boolean
  campanhas?: Partial<Linha>[]
  membros?: Partial<Linha>[]
  /** Combate aberto de uma campanha, com as linhas dos participantes. */
  combates?: Partial<Linha>[]
  participantes?: Partial<Linha>[]
}

const base64url = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
const jwt = (sub: string) =>
  `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url({ sub, role: 'authenticated', exp: 4102444800, email: EMAIL })}.assinatura`
const usuario = { id: EU, email: EMAIL, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: { nome: 'Mestre' } }
const sessao = () => ({
  access_token: jwt(EU),
  refresh_token: 'renovar',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: 4102444800,
  user: usuario,
})

export function campanha(dados: Partial<Linha> = {}): Linha {
  return {
    id: `c-${Math.random().toString(36).slice(2, 8)}`,
    nome: 'A Mina Perdida',
    mestre: EU,
    codigo: 'K7M2QX',
    notas: '',
    sistema: 'dnd5e',
    tema: 'Fantasia',
    descricao: '',
    imagem: null,
    capa_estilo: 'pano',
    capa_matiz: null,
    xp_automatico: false,
    opcoes: {},
    criado_em: new Date().toISOString(),
    ...dados,
  }
}

/** Linha de participante de combate (jogador por padrão, vivo e sem iniciativa). */
export function participante(dados: Partial<Linha> = {}): Linha {
  return {
    id: `p-${Math.random().toString(36).slice(2, 8)}`,
    combate_id: 'cb1',
    tipo: 'jogador',
    personagem_id: null,
    usuario: EU,
    nome: 'Bruna',
    resumo: 'Humano · Guerreiro 1',
    foto: null,
    iniciativa: 10,
    desempate: 0,
    pv: 12,
    pv_max: 12,
    pv_temp: 0,
    morte_sucessos: 0,
    morte_falhas: 0,
    condicoes: [],
    ca: 16,
    morto: false,
    ...dados,
  }
}

class ErroRest extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem)
  }
}

export class NuvemSimulada {
  readonly tabelas: Record<string, Linha[]> = {}
  readonly chamadas: string[] = []
  aprovado: boolean

  constructor(opcoes: OpcoesDaNuvem = {}) {
    this.aprovado = opcoes.aprovado ?? true
    this.tabelas.campanhas = (opcoes.campanhas ?? []).map((c) => campanha(c))
    this.tabelas.membros = (opcoes.membros ?? []).map((m) => ({ apelido: '', personagem_id: null, ...m }))
    this.tabelas.combates = (opcoes.combates ?? []).map((c) => ({ id: 'cb1', campanha_id: 'c1', rodada: 1, vez: null, ...c }))
    this.tabelas.participantes = (opcoes.participantes ?? []).map((x) => participante(x))
  }

  tabela(nome: string): Linha[] {
    return (this.tabelas[nome] ??= [])
  }

  /** Para a página Contas: a conta de teste é a do dono. */
  admin = false
  pedidosDeSenha: Linha[] = []

  private rpc(nome: string, args: Linha): { status: number; corpo: unknown } {
    switch (nome) {
      case 'minha_conta':
        return { status: 200, corpo: [{ aprovado: this.aprovado, admin: this.admin, pendentes: this.pedidosDeSenha.length }] }
      case 'pedir_senha_nova':
        return { status: 200, corpo: '4821' }
      case 'listar_contas':
        return { status: 200, corpo: [] }
      case 'listar_pedidos_de_senha':
        return { status: 200, corpo: this.pedidosDeSenha }
      case 'aprovar_senha':
      case 'recusar_senha':
        this.pedidosDeSenha = this.pedidosDeSenha.filter((p) => p.usuario !== args.p_usuario)
        return { status: 204, corpo: null }
      case 'entrar_na_campanha': {
        const c = this.tabela('campanhas').find((x) => x.codigo === args.p_codigo)
        if (!c) return { status: 400, corpo: { code: 'P0001', message: 'Código não encontrado' } }
        if (!this.tabela('membros').some((m) => m.campanha_id === c.id && m.usuario === EU))
          this.tabela('membros').push({ campanha_id: c.id, usuario: EU, apelido: args.p_apelido, personagem_id: null })
        return { status: 200, corpo: c.id }
      }
      case 'adicionar_monstros': {
        // Igual ao banco: linha de monstro sem vida pública; a vida, a CA e o bloco ficam no segredo (só o mestre lê).
        for (const m of (args.monstros ?? []) as Linha[]) {
          const linha = participante({
            combate_id: args.c,
            tipo: 'monstro',
            usuario: null,
            personagem_id: m.personagem_id ?? null,
            nome: m.nome,
            resumo: m.resumo ?? '',
            foto: m.foto ?? null,
            desempate: m.desempate ?? 0,
            iniciativa: null,
            pv: null,
            pv_max: null,
            pv_temp: null,
            ca: null,
            morte_sucessos: null,
            morte_falhas: null,
          })
          this.tabela('participantes').push(linha)
          this.tabela('segredos_do_combate').push({
            participante_id: linha.id,
            pv: m.pv,
            pv_max: m.pv_max,
            pv_temp: 0,
            ca: m.ca ?? 10,
            condicoes: [],
            monstro: m.monstro ?? {},
          })
        }
        return { status: 200, corpo: null }
      }
      case 'adicionar_aliados': {
        // Igual ao banco: linha de jogador sem ficha e sem dono, com vida e CA públicas; o bloco fica no segredo.
        for (const a of (args.aliados ?? []) as Linha[]) {
          const linha = participante({
            combate_id: args.c,
            tipo: 'jogador',
            usuario: null,
            personagem_id: null,
            nome: a.nome,
            resumo: a.resumo ?? '',
            foto: a.foto ?? null,
            desempate: a.desempate ?? 0,
            iniciativa: null,
            pv: a.pv,
            pv_max: a.pv_max,
            pv_temp: 0,
            ca: a.ca ?? 10,
            morte_sucessos: null,
            morte_falhas: null,
          })
          this.tabela('participantes').push(linha)
          this.tabela('segredos_do_combate').push({
            participante_id: linha.id,
            pv: a.pv,
            pv_max: a.pv_max,
            pv_temp: 0,
            ca: a.ca ?? 10,
            condicoes: [],
            monstro: a.monstro ?? {},
          })
        }
        return { status: 200, corpo: null }
      }
      case 'pegar_ajuste_completo': {
        const a = this.tabela('ajustes_de_vida').find((x) => x.id === args.a && !x.aplicado)
        if (!a) return { status: 200, corpo: null }
        a.aplicado = true
        return {
          status: 200,
          corpo: {
            delta: a.delta ?? null,
            condicao: a.condicao ?? null,
            ligar: a.ligar ?? null,
            morte_sucessos: a.morte_sucessos ?? null,
            morte_falhas: a.morte_falhas ?? null,
          },
        }
      }
      case 'trazer_de_volta': {
        // Igual ao banco: só para quem está morto (jogador, 3 falhas, 0 PV); devolve 1 PV na linha e deixa um ajuste de +1.
        const linha = this.tabela('participantes').find((x) => x.id === args.p)
        if (!linha || linha.tipo !== 'jogador' || Number(linha.morte_falhas) < 3 || Number(linha.pv) !== 0)
          return { status: 400, corpo: { code: 'P0001', message: 'Essa pessoa já não está morta' } }
        Object.assign(linha, { pv: 1, morte_sucessos: 0, morte_falhas: 0 })
        if (linha.usuario)
          this.tabela('ajustes_de_vida').push({ id: this.tabela('ajustes_de_vida').length + 1, participante_id: linha.id, delta: 1, aplicado: false })
        return { status: 200, corpo: null }
      }
      case 'marcar_morte': {
        // Igual ao banco: só quem está a 0 PV e ainda não morreu; aliado (sem dona) levanta na linha, jogador deixa um ajuste.
        const linha = this.tabela('participantes').find((x) => x.id === args.p)
        if (!linha || linha.tipo !== 'jogador' || Number(linha.pv) !== 0 || Number(linha.morte_falhas) >= 3)
          return { status: 400, corpo: { code: 'P0001', message: 'Essa pessoa não está morrendo' } }
        const s = Math.max(0, Math.min(3, Number(args.sucessos)))
        const f = Math.max(0, Math.min(3, Number(args.falhas)))
        const ajustes = this.tabela('ajustes_de_vida')
        if (args.volta || (f < 3 && s >= 3)) {
          Object.assign(linha, { pv: 1, morte_sucessos: 0, morte_falhas: 0 })
          if (linha.usuario) ajustes.push({ id: ajustes.length + 1, participante_id: linha.id, delta: 1, aplicado: false })
        } else {
          Object.assign(linha, { morte_sucessos: s, morte_falhas: f })
          if (linha.usuario) ajustes.push({ id: ajustes.length + 1, participante_id: linha.id, morte_sucessos: s, morte_falhas: f, aplicado: false })
        }
        return { status: 200, corpo: null }
      }
      case 'mesa_da_campanha':
        return {
          status: 200,
          corpo: this.tabela('membros')
            .filter((m) => m.campanha_id === args.c)
            .map((m) => ({
              usuario: m.usuario,
              apelido: m.apelido,
              personagem_id: m.personagem_id,
              personagem_nome: m.personagem_nome ?? null,
              raca: null,
              classe: m.classe ?? null,
              nivel: m.nivel ?? null,
              sistema: m.sistema ?? null,
              modelo_nome: null,
              // Lidos da ficha no banco; aqui o membro pode trazer xp e subida_liberada para o teste.
              xp: m.xp ?? null,
              subida_liberada: m.subida_liberada ?? false,
              retrato: m.retrato ?? null,
            })),
        }
      case 'confirmar_ajuste_de_nivel':
      case 'confirmar_liberacao_do_mestre': {
        // Igual ao banco: só marca o recado de quem chama (e que ainda é da mesa); confirmar de novo não faz nada.
        // Cada rpc cuida do seu tipo: a de nível não consome liberação.
        const deLiberacao = nome === 'confirmar_liberacao_do_mestre'
        const a = this.tabela('ajustes_de_nivel').find((x) => x.id === args.a && (x.liberacao != null) === deLiberacao)
        if (a && a.usuario === EU && this.tabela('membros').some((m) => m.campanha_id === a.campanha_id && m.usuario === EU)) a.aplicado = true
        return { status: 200, corpo: null }
      }
      case 'confirmar_entrega_de_tesouro': {
        const a = this.tabela('entregas_de_tesouro').find((x) => x.id === args.a)
        if (a && a.usuario === EU && this.tabela('membros').some((m) => m.campanha_id === a.campanha_id && m.usuario === EU)) a.aplicado = true
        return { status: 200, corpo: null }
      }
      default:
        return { status: 200, corpo: null }
    }
  }

  /** Filtros do PostgREST que o app usa: col=eq.valor e col=is.null. */
  private filtrar(linhas: Linha[], busca: URLSearchParams): Linha[] {
    let r = linhas
    for (const [col, valor] of busca) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(col)) continue
      const [op, ...resto] = valor.split('.')
      const alvo = resto.join('.')
      if (op === 'eq') r = r.filter((l) => String(l[col]) === alvo)
      else if (op === 'is' && alvo === 'null') r = r.filter((l) => l[col] == null)
      else if (op === 'in') {
        const lista = alvo
          .replace(/^\(|\)$/g, '')
          .split(',')
          .map((s) => s.replace(/^"|"$/g, ''))
        r = r.filter((l) => lista.includes(String(l[col])))
      }
    }
    return r
  }

  private rest(metodo: string, nome: string, busca: URLSearchParams, corpo: unknown, prefer: string): Linha[] {
    const tabela = this.tabela(nome)
    if (metodo === 'GET' || metodo === 'HEAD') return this.filtrar(tabela, busca)
    if (metodo === 'POST') {
      // Igual ao banco (0025 e 0026): XP e subida só com XP automático; liberação com chave em qualquer campanha. Sempre para
      // o membro vinculado a essa ficha, e um tipo por recado. (Aqui a restrição de tipo também sai como 403.)
      if (nome === 'ajustes_de_nivel')
        for (const n of (Array.isArray(corpo) ? corpo : [corpo]) as Linha[]) {
          const chave = n.liberacao as string | undefined
          const tipos = [n.xp, n.liberar, chave].filter((x) => x != null).length
          const vale =
            tipos === 1 &&
            (chave == null ? this.tabela('campanhas').some((c) => c.id === n.campanha_id && c.xp_automatico) : /^[a-z0-9-]{1,40}$/.test(chave)) &&
            this.tabela('membros').some((m) => m.campanha_id === n.campanha_id && m.usuario === n.usuario && m.personagem_id === n.personagem_id)
          if (!vale) throw new ErroRest(403, 'new row violates row-level security policy for table "ajustes_de_nivel"')
        }
      const novas = (Array.isArray(corpo) ? corpo : [corpo]) as Linha[]
      const chave = busca.get('on_conflict')?.split(',') ?? ['id']
      return novas.map((nova) => {
        const existente = /merge-duplicates/.test(prefer) ? tabela.find((l) => chave.every((k) => l[k] === nova[k])) : undefined
        if (existente) return Object.assign(existente, nova)
        const linha =
          nome === 'campanhas'
            ? campanha({ mestre: EU, ...nova })
            : nome === 'entregas_de_tesouro'
              ? { id: tabela.length + 1, aplicado: false, criado_em: new Date().toISOString(), ...nova }
              : nome === 'ajustes_de_nivel'
                ? { id: tabela.length + 1, xp: null, liberar: null, liberacao: null, aplicado: false, criado_em: new Date().toISOString(), ...nova }
                : { id: `id-${tabela.length + 1}`, ...nova }
        tabela.push(linha)
        return linha
      })
    }
    if (metodo === 'PATCH') {
      const mudadas = this.filtrar(tabela, busca).map((l) => Object.assign(l, corpo))
      // Igual ao gatilho do banco (0023): a vida do segredo decide a marca de morto na linha do monstro.
      if (nome === 'segredos_do_combate')
        for (const sg of mudadas) {
          const linha = this.tabela('participantes').find((x) => x.id === sg.participante_id && x.tipo === 'monstro')
          if (linha) linha.morto = Number(sg.pv) + Number(sg.pv_temp ?? 0) <= 0
        }
      return mudadas
    }
    if (metodo === 'DELETE') {
      const fora = this.filtrar(tabela, busca)
      this.tabelas[nome] = tabela.filter((l) => !fora.includes(l))
      return fora
    }
    return []
  }

  async atender(route: Route) {
    const pedido = route.request()
    const url = new URL(pedido.url())
    const metodo = pedido.method()
    const caminho = url.pathname
    this.chamadas.push(`${metodo} ${caminho.replace(/^\/(rest|auth)\/v1\//, '')}`)
    const json = (status: number, corpo: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) })

    if (caminho.startsWith('/auth/v1/')) {
      if (caminho.endsWith('/user')) return json(200, usuario)
      if (caminho.endsWith('/token') || caminho.endsWith('/signup')) return json(200, sessao())
      if (caminho.endsWith('/logout')) return route.fulfill({ status: 204 })
      return json(200, {})
    }

    const corpo = pedido.postData() ? pedido.postDataJSON() : undefined
    if (caminho.startsWith('/rest/v1/rpc/')) {
      const r = this.rpc(caminho.split('/').pop()!, (corpo ?? {}) as Linha)
      return json(r.status, r.corpo)
    }

    if (caminho.startsWith('/rest/v1/')) {
      let linhas: Linha[]
      try {
        linhas = this.rest(metodo, caminho.split('/').pop()!, url.searchParams, corpo, pedido.headers()['prefer'] ?? '')
      } catch (e) {
        if (e instanceof ErroRest) return json(e.status, { code: '42501', message: e.message })
        throw e
      }
      if ((pedido.headers()['accept'] ?? '').includes('vnd.pgrst.object')) {
        if (linhas.length !== 1)
          return json(406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: '', hint: null })
        return json(200, linhas[0])
      }
      return json(200, linhas)
    }

    return route.fulfill({ status: 404, body: '' })
  }
}

/** Liga a nuvem simulada na página. Chame antes do primeiro goto. */
export async function ligarNuvem(page: Page, opcoes: OpcoesDaNuvem = {}): Promise<NuvemSimulada> {
  const nuvem = new NuvemSimulada(opcoes)
  await page.route(/\.supabase\.co\//, (route) => nuvem.atender(route))
  await page.routeWebSocket(/\.supabase\.co\//, () => {})
  if (opcoes.logado ?? true)
    await page.addInitScript(
      ([chave, valor]) => {
        if (!localStorage.getItem(chave)) localStorage.setItem(chave, valor)
      },
      [`sb-${PROJETO}-auth-token`, JSON.stringify(sessao())] as const,
    )
  return nuvem
}

/** Falha o teste se a página lançar um erro de JavaScript. */
export function vigiarErros(page: Page): string[] {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  return erros
}

/** No celular, os ajustes do mapa aberto ficam atrás do botão "Ajustes"; no computador já estão no painel. */
export async function abrirAjustes(page: Page) {
  const botao = page.getByRole('button', { name: 'Ajustes', exact: true })
  // No computador ele fica escondido: espera o mapa abrir, à vista ou não.
  await page.locator('.editor-mapa__abrir-ajustes').waitFor({ state: 'attached' })
  if ((await botao.isVisible()) && (await botao.getAttribute('aria-pressed')) !== 'true') await botao.click()
}
