import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AvisoDeInvocacoes } from './AvisoDeInvocacoes'
import { calcularFicha } from '../../../regras/dnd5e/motor/ficha'
import { sinal } from '../../../rolagem/rolagem'
import type { Personagem } from '../../../regras/dnd5e/tipos'
import { Icone } from '../../componentes/Icone'
import { MenuDeAcoes } from '../../componentes/MenuDeAcoes'
import { CampoRetrato, Retrato } from '../../componentes/CampoRetrato'
import { Dialogo } from '../../componentes/Dialogo'
import { opcoesJaUsadas, SeletorEscolha } from '../../componentes/SeletorEscolha'
import { escolhasPendentes } from '../../../regras/dnd5e/motor/progressao'
import { Topo } from '../../componentes/Topo'
import { personagens, usePersonagens } from '../../estado'
import { caminho, irPara } from '../../rotas'
import { useLivrosAtivos, useLivrosDaFicha } from '../../livros'
import { fichaDisponivel, resumoPersonagem } from '../../util'
import { blocosDisponiveis, SECOES, type Bloco } from './blocos'
import { ABA_PERSONALIZADA, alternarOculto, definirTodosOcultos, type Layout } from '../../../layout/layout'
import type { DialogoFicha } from './contexto'
import { DialogoDescanso, DialogoNivel } from './Dialogos'
import { BarraDeNivel, xpQueFalta } from './blocos/BarraDeNivel'
import { podeSubirDeNivel, xpEfetivo } from '../../../regras/dnd5e/motor/xp'
import { useRegrasDaCampanha } from './useRegrasDaCampanha'
import { TROCA_DE_TRUQUES } from '../../../regras/dnd5e/campanha'
import { avisoDeEdicao } from '../../../regras/dnd5e/edicoes'
import { Painel } from './Painel'
import { BarraDaAba } from '../../componentes/BarraDaAba'
import { useAbaLembrada } from '../../useAbaLembrada'
import { useLayout, useTela } from './useLayout'

const MOTIVO_DA_CONFERENCIA = {
  ok: null,
  conferindo: 'Conferindo a campanha…',
  falhou: 'Não deu para conferir a campanha. Verifique a internet.',
}

export function Ficha({ id }: { id: string }) {
  useLivrosAtivos() // redesenha quando um livro termina de baixar
  const lista = usePersonagens()
  const p = lista.find((x) => x.id === id)

  useEffect(() => {
    document.title = p ? `${p.nome} · Tomo` : 'Tomo'
    return () => {
      document.title = 'Tomo'
    }
  }, [p])

  if (!p) {
    return (
      <>
        <Topo voltarPara={caminho.lista()} titulo="Ficha" />
        <main id="conteudo" tabIndex={-1} className="pagina vazio">
          <h1>Ficha não encontrada</h1>
          <p className="suave">Ela pode ter sido excluída ou estar salva em outro aparelho.</p>
          <a className="botao" href={caminho.lista()}>
            Ver personagens
          </a>
        </main>
      </>
    )
  }
  if (!fichaDisponivel(p)) {
    return (
      <>
        <Topo voltarPara={caminho.lista()} titulo={p.nome} />
        <main id="conteudo" tabIndex={-1} className="pagina vazio">
          <h1>Livro ainda não carregado</h1>
          <p className="suave">
            Esta ficha usa um livro que ainda não terminou de baixar. Confira a internet e a conta, e a ficha abre sozinha quando o livro chegar. Nada
            foi alterado.
          </p>
          <a className="botao" href={caminho.lista()}>
            Ver personagens
          </a>
        </main>
      </>
    )
  }
  return <FichaPersonagem key={p.id} p={p} />
}

interface PropsFicha {
  p: Personagem
  /** Ficha de outra pessoa (mestre vendo a mesa): sem editar, descansar ou subir de nível. */
  somenteLeitura?: boolean
  voltarPara?: string
  acoesExtras?: ReactNode
}

export function FichaPersonagem({ p, somenteLeitura = false, voltarPara = caminho.lista(), acoesExtras }: PropsFicha) {
  const f = calcularFicha(p)
  const [dialogo, setDialogo] = useState<DialogoFicha | null>(null)
  const [editando, setEditando] = useState(false)
  // Modo de jogo: esconde o que é montar a ficha e deixa o que se usa na mesa (lembrado no aparelho).
  const [jogando, setJogando] = useState(lerModoDeJogo)
  const alternarJogo = () => {
    const novo = !jogando
    setJogando(novo)
    if (novo) setEditando(false)
    try {
      localStorage.setItem(CHAVE_MODO_JOGO, novo ? '1' : '0')
    } catch {
      // Sem armazenamento: vale só nesta visita.
    }
  }
  // A aba Personalizada é a que abre primeiro.
  const [aba, setAba] = useAbaLembrada(p.id, ABA_PERSONALIZADA)
  const [escolhendo, setEscolhendo] = useState(false)
  const tela = useTela()
  const campanha = useRegrasDaCampanha(p.id, !somenteLeitura)
  const sobXp = campanha.sobXp
  const travadoPeloXp = sobXp && p.nivel < 20 && !podeSubirDeNivel(p)
  // Conta conectada e ainda sem saber o que a campanha impõe: subir de nível espera.
  const esperaDaCampanha = somenteLeitura || p.nivel >= 20 ? null : MOTIVO_DA_CONFERENCIA[campanha.conferencia]
  const mostrarXp = sobXp && !somenteLeitura
  // Edição que a campanha não aceita: só avisa, a ficha continua onde está.
  const avisoDaEdicao = avisoDeEdicao(p, campanha.opcoes)
  // XP que chegou (recado do mestre aplicado) enquanto a ficha está aberta: aviso curto até o jogador dispensar.
  const xpAgora = xpEfetivo(p)
  const ultimoXp = useRef({ id: p.id, xp: xpAgora, nivel: p.nivel })
  const [xpGanho, setXpGanho] = useState(0)
  useEffect(() => {
    const antes = ultimoXp.current
    ultimoXp.current = { id: p.id, xp: xpAgora, nivel: p.nivel }
    if (antes.id !== p.id) setXpGanho(0)
    // Subir de nível eleva o XP até o piso do novo nível sem XP novo: não é ganho.
    else if (antes.nivel === p.nivel && xpAgora > antes.xp) setXpGanho((g) => g + xpAgora - antes.xp)
  }, [p.id, p.nivel, xpAgora])
  const conjurador = f.conjuracao !== null
  // Recalcula a lista só quando muda o que define quais blocos existem.
  const blocos = useMemo(() => blocosDisponiveis(f), [conjurador, f.magiasDeTalento > 0])
  const atualizar = (novo: Personagem) => (somenteLeitura ? novo : personagens.salvar(novo))
  const fechar = () => setDialogo(null)
  const props = { p, f, jogando: jogando && !somenteLeitura, atualizar, abrir: setDialogo, travadoPeloXp, esperaDaCampanha }
  const { layout, definir, restaurar, personalizado, minha, definirMinha, restaurarMinha, minhaAlterada } = useLayout(
    p,
    atualizar,
    blocos,
    tela,
    somenteLeitura,
  )
  // Abas com algum bloco à vista. Organizando, aparecem todas, para dar para levar blocos a uma aba vazia.
  const abas = [
    { id: ABA_PERSONALIZADA, titulo: 'Personalizada' },
    ...SECOES.filter((x) => editando || layout.some((i) => i.secao === x.id && !i.oculto)),
  ]
  const abaAtual = abas.some((x) => x.id === aba) ? aba : ABA_PERSONALIZADA
  const naMinha = abaAtual === ABA_PERSONALIZADA
  const painel = {
    ...props,
    blocos,
    tela,
    layout: naMinha ? minha : layout,
    secao: abaAtual,
    aoMudarLayout: naMinha ? definirMinha : definir,
    abaPersonalizada: naMinha,
  }

  return (
    <>
      <Topo
        voltarPara={voltarPara}
        titulo={p.nome}
        acoes={
          somenteLeitura ? (
            acoesExtras
          ) : (
            <>
              <button type="button" className="botao botao--fantasma" onClick={() => setDialogo('descanso')} aria-label="Descansar">
                <Icone nome="fogueira" />
                <span className="so-largo">Descansar</span>
              </button>
              {!jogando && (
                <button
                  type="button"
                  className="botao"
                  onClick={() => setDialogo('nivel')}
                  disabled={p.nivel >= 20 || travadoPeloXp || esperaDaCampanha !== null}
                  aria-label="Subir de nível"
                >
                  <Icone nome="seta_cima" />
                  <span className="so-largo">Subir de nível</span>
                  <span className="so-estreito" aria-hidden="true">
                    Nível
                  </span>
                </button>
              )}
            </>
          )
        }
      />
      <main id="conteudo" tabIndex={-1} className={`pagina ficha ficha--dnd${jogando ? ' ficha--jogo' : ''}`}>
        <header className="ficha__cabeca">
          <BotaoRetrato p={p} somenteLeitura={somenteLeitura || jogando} aoMudar={(retrato) => atualizar({ ...p, retrato })} />
          <div className="ficha__titulo">
            <p className="rotulo">{resumoPersonagem(p)}</p>
            <div className="ficha__nome">
              <h1>{p.nome}</h1>
              <span className="ficha__nivel" title={`Nível ${p.nivel} · proficiência ${sinal(f.proficiencia)}`}>
                <span className="ficha__nivel-rotulo">Nível</span>
                <span className="ficha__nivel-numero numeros">{p.nivel}</span>
              </span>
            </div>
            {p.conceito && <p className="suave">{p.conceito}</p>}
            {esperaDaCampanha && !jogando && (
              <p className="campo__ajuda" role="status">
                {esperaDaCampanha}
              </p>
            )}
            {mostrarXp && (
              <div className="ficha__xp">
                <BarraDeNivel p={p} />
                <div role="status" aria-live="polite">
                  {xpGanho > 0 && (
                    <p className="ficha__xp-ganho numeros">
                      +{xpGanho.toLocaleString('pt-BR')} XP{' '}
                      <button type="button" className="botao botao--fantasma" onClick={() => setXpGanho(0)} aria-label="Dispensar aviso de XP">
                        Ok
                      </button>
                    </p>
                  )}
                </div>
                {travadoPeloXp && !jogando && (
                  <p className="ficha__xp-motivo">Faltam {xpQueFalta(p).toLocaleString('pt-BR')} XP, ou peça ao mestre.</p>
                )}
              </div>
            )}
          </div>
          {somenteLeitura && <p className="etiqueta">Só leitura</p>}
          {!somenteLeitura && (
            <div className="ficha__modos">
              <button type="button" className="botao botao--primario" aria-pressed={jogando} onClick={alternarJogo}>
                <Icone nome="d20" />
                {jogando ? 'Sair do modo de jogo' : 'Modo de jogo'}
              </button>
              {!editando && !jogando && (
                <MenuDeAcoes
                  rotulo="Mais ações da ficha"
                  gatilho={{ texto: 'Mais', icone: 'ajustes' }}
                  acoes={[
                    { texto: 'Editar ficha', icone: 'editar', aoEscolher: () => irPara(caminho.editarFicha(p.id)) },
                    { texto: 'Organizar', icone: 'grade', aoEscolher: () => setEditando(true) },
                    ...(naMinha ? [{ texto: 'Escolher o que aparece', icone: 'olho' as const, aoEscolher: () => setEscolhendo(true) }] : []),
                  ]}
                />
              )}
            </div>
          )}
        </header>

        {editando && (
          <div className="barra-organizar" role="region" aria-label="Organizando a ficha">
            <p>
              <strong>Organizando.</strong> Arraste pela alça <Icone nome="alca" tamanho={16} /> ou toque em <Icone nome="ajustes" tamanho={16} />{' '}
              para mudar largura, posição ou esconder. {tela === 'larga' ? 'Este layout vale para telas largas.' : 'Este layout vale para o celular.'}
            </p>
            <div className="acoes">
              {(naMinha ? minhaAlterada : personalizado) && (
                <button type="button" className="botao botao--fantasma" onClick={naMinha ? restaurarMinha : restaurar}>
                  Restaurar padrão
                </button>
              )}
              <button type="button" className="botao botao--primario" onClick={() => setEditando(false)}>
                Pronto
              </button>
            </div>
          </div>
        )}

        {avisoDaEdicao && (
          <p className="aviso" role="status">
            {avisoDaEdicao}
          </p>
        )}

        {f.avisos.map((a) => {
          // Aviso com várias linhas (a exaustão): título e um efeito por marcador.
          const [titulo, ...efeitos] = a.split('\n')
          return efeitos.length ? (
            <div key={a} className="aviso">
              {titulo}
              <ul className="aviso__efeitos">
                {efeitos.map((e) => (
                  <li key={e} className={e === 'Morte.' ? 'exaustao-morte' : undefined}>
                    {e}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p key={a} className="aviso">
              {a}
            </p>
          )
        })}

        {!somenteLeitura && <AvisoDeInvocacoes p={p} atualizar={atualizar} />}

        {!somenteLeitura && !jogando && <EscolhasPendentes p={p} atualizar={atualizar} />}

        <nav className="abas-ficha" aria-label="Seções da ficha">
          {abas.map((x) => (
            <button
              key={x.id}
              type="button"
              className="abas-ficha__aba"
              aria-current={x.id === abaAtual ? 'page' : undefined}
              onClick={() => setAba(x.id)}
            >
              {x.titulo}
            </button>
          ))}
          <BarraDaAba ativa={abaAtual} />
        </nav>

        {somenteLeitura ? (
          // fieldset desativado: todos os campos e botões da ficha ficam só para ver.
          <fieldset disabled className="somente-leitura">
            <legend className="visualmente-oculto">Ficha só para leitura</legend>
            <Painel {...painel} editando={false} />
          </fieldset>
        ) : (
          <Painel {...painel} editando={editando} />
        )}

        <DialogoVisibilidade aberto={escolhendo} aoFechar={() => setEscolhendo(false)} blocos={blocos} layout={minha} aoMudar={definirMinha} />
      </main>

      <DialogoDescanso aberto={dialogo === 'descanso'} aoFechar={fechar} p={p} f={f} atualizar={atualizar} />
      <DialogoNivel
        aberto={dialogo === 'nivel'}
        aoFechar={fechar}
        p={p}
        f={f}
        atualizar={atualizar}
        travadoPeloXp={travadoPeloXp}
        trocaDeTruque={campanha.opcoes[TROCA_DE_TRUQUES] === true}
      />
    </>
  )
}

const CHAVE_MODO_JOGO = 'tomo:modo-jogo'
function lerModoDeJogo(): boolean {
  try {
    return localStorage.getItem(CHAVE_MODO_JOGO) === '1'
  } catch {
    return false
  }
}

/** Escolhas que ficaram vazias (fichas antigas): dá para completar aqui mesmo. */
function EscolhasPendentes({ p, atualizar }: { p: Personagem; atualizar: (p: Personagem) => void }) {
  const livros = useLivrosDaFicha(p)
  const pendentes = escolhasPendentes(p)
  if (pendentes.length === 0) return null
  return (
    <section className="nota pendentes" aria-labelledby="t-pendentes">
      <h2 id="t-pendentes">Faltam escolhas</h2>
      <p>Complete quando puder.</p>
      {pendentes.map((e) => (
        <SeletorEscolha
          subclasseId={p.subclasseId}
          key={e.id}
          escolha={e}
          valor={undefined}
          bloqueadas={opcoesJaUsadas(e.id, p.escolhasDeClasse)}
          escolhas={p.escolhasDeClasse}
          magias={p.magias.map((m) => m.id)}
          idiomasConhecidos={calcularFicha(p).proficiencias.idiomas}
          livros={livros}
          aoMudar={(v) => atualizar({ ...p, escolhasDeClasse: { ...p.escolhasDeClasse, [e.id]: v } })}
        />
      ))}
    </section>
  )
}

/** Foto no cabeçalho da ficha: tocar abre a troca. Sem foto, um atalho discreto para adicionar. */
function BotaoRetrato({ p, somenteLeitura, aoMudar }: { p: Personagem; somenteLeitura: boolean; aoMudar: (r: string | undefined) => void }) {
  const [aberto, setAberto] = useState(false)
  if (somenteLeitura) return p.retrato ? <Retrato src={p.retrato} nome={p.nome} tamanho={72} /> : null
  return (
    <>
      <button
        type="button"
        className={`ficha__retrato ${p.retrato ? '' : 'ficha__retrato--vazio'}`}
        onClick={() => setAberto(true)}
        aria-label={p.retrato ? 'Trocar a foto' : 'Adicionar foto'}
      >
        {p.retrato ? <Retrato src={p.retrato} nome={p.nome} tamanho={72} /> : <Icone nome="foto" tamanho={24} />}
      </button>
      <Dialogo aberto={aberto} titulo="Foto do personagem" aoFechar={() => setAberto(false)}>
        <CampoRetrato valor={p.retrato} nome={p.nome} aoMudar={aoMudar} />
      </Dialogo>
    </>
  )
}

/** Lista de tudo o que existe na ficha, com um olho para mostrar ou esconder na aba Personalizada. */
function DialogoVisibilidade({
  aberto,
  aoFechar,
  blocos,
  layout,
  aoMudar,
}: {
  aberto: boolean
  aoFechar: () => void
  blocos: Bloco[]
  layout: Layout
  aoMudar: (l: Layout) => void
}) {
  const oculto = new Map(layout.map((x) => [x.id, x.oculto]))
  const visiveis = layout.filter((x) => !x.oculto).length
  return (
    <Dialogo
      aberto={aberto}
      titulo="O que aparece na aba Personalizada"
      aoFechar={aoFechar}
      rodape={
        <button type="button" className="botao botao--primario" onClick={aoFechar}>
          Pronto
        </button>
      }
    >
      <div className="visibilidade__topo">
        <p className="suave numeros">
          {visiveis} de {layout.length} à mostra
        </p>
        <div className="acoes">
          <button type="button" className="botao botao--fantasma" onClick={() => aoMudar(definirTodosOcultos(layout, false))}>
            Mostrar tudo
          </button>
          <button type="button" className="botao botao--fantasma" onClick={() => aoMudar(definirTodosOcultos(layout, true))}>
            Esconder tudo
          </button>
        </div>
      </div>
      {SECOES.map((secao) => {
        const daSecao = blocos.filter((b) => b.secao === secao.id)
        if (daSecao.length === 0) return null
        return (
          <section key={secao.id} className="visibilidade__grupo" aria-labelledby={`vis-${secao.id}`}>
            <h3 id={`vis-${secao.id}`} className="rotulo">
              {secao.titulo}
            </h3>
            <ul className="visibilidade__lista">
              {daSecao.map((b) => {
                const mostra = oculto.get(b.id) === false
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      className={`visibilidade__item ${mostra ? '' : 'visibilidade__item--oculto'}`}
                      aria-pressed={mostra}
                      onClick={() => aoMudar(alternarOculto(layout, b.id))}
                    >
                      <span>{b.titulo}</span>
                      <Icone nome={mostra ? 'olho' : 'olho_fechado'} />
                      <span className="visualmente-oculto">{mostra ? 'à mostra' : 'escondido'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </Dialogo>
  )
}
