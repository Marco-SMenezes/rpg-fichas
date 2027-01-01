import { useEffect, useRef, useState } from 'react'
import { useRolador } from '../../componentes/Rolador'
import {
  apagarCampanha,
  limparRolagens,
  mesaDaCampanha,
  obterCampanha,
  ouvirRolagens,
  removerDaMesa,
  alterarCampanha,
  rolagensRecentes,
  sairDaCampanha,
  salvarNotas,
  trocarCodigo,
  vincularPersonagem,
  type MembroDaMesa,
  type MinhaCampanha,
} from '../../../nuvem/campanhas'
import { recadosPendentesDaCampanha } from '../../../nuvem/nivel'
import { fichaServe, juntarRolagens, nomeDoSistema, type RolagemDaMesa } from '../../../nuvem/mesa'
import { LADO_DA_IMAGEM, retratoValido } from '../../../imagem/retrato'
import { sincronizar } from '../../../nuvem/nuvem'
import { CLASSES, RACAS } from '../../../regras/dnd5e/dados'
import { Dialogo } from '../../componentes/Dialogo'
import { CampoRetrato } from '../../componentes/CampoRetrato'
import { Icone } from '../../componentes/Icone'
import { MenuDeAcoes } from '../../componentes/MenuDeAcoes'
import { DetalheDados } from '../../componentes/Rolador'
import { Topo } from '../../componentes/Topo'
import { useNuvem, usePersonagens } from '../../estado'
import { useFichasLivres, useModelos } from '../../../universal/armazenamento'
import { caminho, irPara, type AbaDaCampanha } from '../../rotas'
import { Anotacoes } from './Anotacoes'
import { Combate } from './Combate'
import { Mapas } from './Mapas'
import { RegioesLiberadas } from './RegioesLiberadas'
import { listarRegioesLiberadas } from '../../../nuvem/mapas'
import { AcoesDoMembro } from './AcoesDoMembro'
import { OpcoesDeRegra } from './OpcoesDeRegra'
import { regrasDeCampanha } from '../../../regras/sistemas'
import { Escudo } from './Escudo'
import { Trilhas } from './Trilhas'
import { Tesouro } from './Tesouro'
import { useCarga } from './usarCarga'
import { carregarCombate, ouvirCombate } from '../../../nuvem/combate'
import { BarraDaAba } from '../../componentes/BarraDaAba'
import { ordenarParticipantes } from '../../../combate/regras'

const nomeDaClasse = (id: string | null) => CLASSES.find((c) => c.id === id)?.nome ?? ''
const nomeDaRaca = (id: string | null) => RACAS.find((r) => r.id === id)?.nome ?? ''

export function Campanha({ id, aba = null, nota = null }: { id: string; aba?: AbaDaCampanha | null; nota?: string | null }) {
  const nuvem = useNuvem()
  const {
    dados: c,
    setDados,
    erro,
    carregando,
  } = useCarga(() => (nuvem.status === 'logado' ? obterCampanha(id) : Promise.resolve(null)), [id, nuvem.status])

  // O Escudo deixa as rolagens secretas quando abre; enquanto a campanha carrega, já valem como secretas.
  const { definirSecretaPorPadrao } = useRolador()
  const esperandoEscudo = aba === 'escudo' && !c
  useEffect(() => {
    if (!esperandoEscudo) return
    definirSecretaPorPadrao(true)
    return () => definirSecretaPorPadrao(false)
  }, [esperandoEscudo, definirSecretaPorPadrao])

  useEffect(() => {
    if (c) document.title = `${c.nome} · Tomo`
    return () => {
      document.title = 'Tomo'
    }
  }, [c])

  return (
    <>
      <Topo voltarPara={caminho.campanhas()} titulo={c?.nome ?? 'Campanha'} />
      <main id="conteudo" tabIndex={-1} className="pagina campanha">
        {erro && (
          <p className="aviso" role="alert">
            {erro}
          </p>
        )}
        {(carregando || nuvem.status === 'iniciando') && !c && <p className="suave">Carregando…</p>}
        {!carregando && !c && !erro && nuvem.status !== 'iniciando' && (
          <div className="vazio">
            <h1>Campanha não encontrada</h1>
            <p className="suave">{nuvem.status === 'logado' ? 'Você saiu dela ou ela foi apagada.' : 'Entre na sua conta para ver as campanhas.'}</p>
            <a className="botao" href={caminho.campanhas()}>
              Ver campanhas
            </a>
          </div>
        )}
        {c && <ConteudoCampanha c={c} aoMudar={setDados} aba={aba} nota={nota} />}
      </main>
    </>
  )
}

function ConteudoCampanha({
  c,
  aoMudar,
  aba,
  nota,
}: {
  c: MinhaCampanha
  aoMudar: (c: MinhaCampanha) => void
  aba: AbaDaCampanha | null
  nota: string | null
}) {
  const mesa = useCarga(() => mesaDaCampanha(c.id), [c.id, c.meuPersonagem])
  // O escudo só existe para o mestre; jogador que abrir o endereço vê a campanha.
  const temTesouro = c.souMestre && c.sistema === 'dnd5e'
  // O jogador só tem a aba Mapas quando o mestre libera um mapa de região (ou quando abre o endereço dela).
  const liberadas = useCarga(() => (c.souMestre ? Promise.resolve([]) : listarRegioesLiberadas(c.id)), [c.id, c.souMestre, aba])
  const temMapas = c.souMestre || aba === 'mapas' || !!liberadas.dados?.length
  const abaReal = ((aba === 'escudo' || aba === 'trilhas') && !c.souMestre) || (aba === 'tesouro' && !temTesouro) ? null : aba
  const [editando, setEditando] = useState(false)
  return (
    <>
      <header className="campanha__cabeca">
        {c.imagem ? (
          <img className="campanha__imagem" src={c.imagem} alt={`Imagem da campanha ${c.nome}`} />
        ) : (
          <span className="campanha__imagem campanha__imagem--vazia" aria-hidden="true">
            {c.nome.trim()[0]?.toUpperCase()}
          </span>
        )}
        <div className="campanha__titulo">
          <p className="campanha__etiquetas">
            <span className={`etiqueta-campanha${c.souMestre ? ' etiqueta-campanha--mestre' : ''}`}>
              {c.souMestre ? 'Você é o mestre' : 'Você é jogador'}
            </span>
            <span className="etiqueta-campanha">{nomeDoSistema(c.sistema)}</span>
            {c.tema && <span className="etiqueta-campanha">{c.tema}</span>}
          </p>
          <h1>{c.nome}</h1>
          {c.descricao && <p className="campanha__descricao">{c.descricao}</p>}
        </div>
        {c.souMestre && (
          <button type="button" className="botao campanha__editar" onClick={() => setEditando(true)}>
            <Icone nome="ajustes" />
            Editar campanha
          </button>
        )}
      </header>
      {c.souMestre && (
        <Dialogo aberto={editando} titulo="Editar campanha" aoFechar={() => setEditando(false)}>
          <DadosDaCampanha c={c} aoMudar={aoMudar} />
          <ZonaDePerigo c={c} />
        </Dialogo>
      )}

      <nav className="abas-ficha campanha__abas" aria-label="Partes da campanha">
        <a className="abas-ficha__aba" href={caminho.campanha(c.id)} aria-current={abaReal === null ? 'page' : undefined}>
          <Icone nome="mapa" />
          Campanha
        </a>
        <a className="abas-ficha__aba" href={caminho.campanha(c.id, 'combate')} aria-current={aba === 'combate' ? 'page' : undefined}>
          <Icone nome="espadas" />
          Combate
        </a>
        {temMapas && (
          <a className="abas-ficha__aba" href={caminho.campanha(c.id, 'mapas')} aria-current={abaReal === 'mapas' ? 'page' : undefined}>
            <Icone nome="bussola" />
            Mapas
          </a>
        )}
        <a className="abas-ficha__aba" href={caminho.campanha(c.id, 'anotacoes')} aria-current={aba === 'anotacoes' ? 'page' : undefined}>
          <Icone nome="livro" />
          Anotações
        </a>
        {c.souMestre && (
          <a className="abas-ficha__aba" href={caminho.campanha(c.id, 'escudo')} aria-current={abaReal === 'escudo' ? 'page' : undefined}>
            <Icone nome="escudo" />
            Escudo
          </a>
        )}
        {c.souMestre && (
          <a className="abas-ficha__aba" href={caminho.campanha(c.id, 'trilhas')} aria-current={abaReal === 'trilhas' ? 'page' : undefined}>
            <Icone nome="musica" />
            Trilhas
          </a>
        )}
        {temTesouro && (
          <a className="abas-ficha__aba" href={caminho.campanha(c.id, 'tesouro')} aria-current={abaReal === 'tesouro' ? 'page' : undefined}>
            <Icone nome="tesouro" />
            Tesouro
          </a>
        )}
        <BarraDaAba ativa={abaReal ?? 'campanha'} />
      </nav>

      {aba === 'combate' ? (
        <Combate c={c} />
      ) : abaReal === 'mapas' ? (
        c.souMestre ? (
          <Mapas c={c} abrir={nota} />
        ) : (
          <RegioesLiberadas c={c} abrir={nota} />
        )
      ) : aba === 'anotacoes' ? (
        <Anotacoes c={c} abrirNota={nota} />
      ) : abaReal === 'escudo' ? (
        <Escudo c={c} />
      ) : abaReal === 'trilhas' ? (
        <Trilhas c={c} />
      ) : abaReal === 'tesouro' ? (
        <Tesouro c={c} />
      ) : (
        <>
          {/* Faixas inteiras, uma embaixo da outra: sem colunas, não sobram buracos. A mesa vem primeiro. */}
          <div className="campanha__faixas">
            {!c.souMestre && <MinhaFicha c={c} aoMudar={aoMudar} />}
            <CombateAgora c={c} />
            {/* A mesa é uma lista curta: fica estreita ao lado das anotações, as duas com a mesma altura. */}
            <div className="campanha__dupla">
              <Mesa
                c={c}
                membros={mesa.dados ?? []}
                erro={mesa.erro}
                aoRemover={() => void mesa.recarregar()}
                aoAtualizar={mesa.recarregar}
                aoMudar={aoMudar}
              />
              <Notas c={c} />
            </div>
          </div>

          {/* As rolagens ficam por último, embaixo de tudo. */}
          <Rolagens c={c} />

          {!c.souMestre && <ZonaDePerigo c={c} />}
        </>
      )}
    </>
  )
}

/** Combate rolando nesta campanha: a rodada, de quem é a vez e a ordem, com o atalho para a aba. Some quando não há combate. */
export function CombateAgora({ c }: { c: MinhaCampanha }) {
  const { dados, recarregar } = useCarga(() => carregarCombate(c.id), [c.id])
  useEffect(() => ouvirCombate(c.id, () => void recarregar()), [c.id, recarregar])
  if (!dados?.combate) return null
  const ordem = ordenarParticipantes(dados.participantes)
  const vez = ordem.find((x) => x.id === dados.combate!.vez)
  return (
    <section className="bloco campanha__combate" aria-labelledby="t-combate-agora">
      <div>
        <p className="rotulo" id="t-combate-agora">
          Combate em andamento
        </p>
        <p className="campanha__combate-estado">
          Rodada {dados.combate.rodada}
          {vez && <> · vez de {vez.nome}</>}
        </p>
        {ordem.length > 0 && (
          <p className="campanha__combate-ordem">
            {ordem.map((x) => (
              <span key={x.id} className={`etiqueta-campanha${x.id === vez?.id ? ' etiqueta-campanha--mestre' : ''}`}>
                {x.nome}
                {x.iniciativa !== null && ` · ${x.iniciativa}`}
              </span>
            ))}
          </p>
        )}
      </div>
      <a className="botao botao--primario" href={caminho.campanha(c.id, 'combate')}>
        Ir para o combate
      </a>
    </section>
  )
}

/** O código de convite, no canto da faixa da mesa (só o mestre vê). */
function Convite({ c, aoMudar }: { c: MinhaCampanha; aoMudar: (c: MinhaCampanha) => void }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <div className="convite" role="group" aria-labelledby="t-convite">
      <span className="rotulo" id="t-convite">
        Convite
      </span>
      <span className="convite__codigo numeros" translate="no">
        {c.codigo}
      </span>
      <span className="convite__botoes">
        <button
          type="button"
          className="botao"
          onClick={() => {
            void navigator.clipboard?.writeText(c.codigo).then(() => setCopiado(true))
          }}
        >
          <Icone nome="copiar" />
          {copiado ? 'Copiado' : 'Copiar'}
        </button>
        <MenuDeAcoes
          rotulo="Mais ações do convite"
          acoes={[
            {
              texto: 'Gerar outro código',
              icone: 'historico',
              detalhe: 'O código antigo deixa de valer; quem já entrou continua.',
              aoEscolher: () => void trocarCodigo(c.id).then((codigo) => aoMudar({ ...c, codigo })),
            },
          ]}
        />
      </span>
    </div>
  )
}

/** A identidade da campanha, só para o mestre. Como ao criar personagem e campanha, a imagem vem primeiro. */
function DadosDaCampanha({ c, aoMudar }: { c: MinhaCampanha; aoMudar: (c: MinhaCampanha) => void }) {
  const [nome, setNome] = useState(c.nome)
  const [tema, setTema] = useState(c.tema)
  const [descricao, setDescricao] = useState(c.descricao)
  return (
    <section className="bloco campanha__dados" aria-label="Dados da campanha">
      <CampoImagem c={c} aoMudar={aoMudar} />
      <label className="campo">
        <span className="rotulo">Nome da campanha</span>
        <input
          value={nome}
          maxLength={80}
          onChange={(e) => setNome(e.target.value)}
          onBlur={() => {
            if (nome.trim() && nome !== c.nome) void alterarCampanha(c.id, { nome: nome.trim() }).then(() => aoMudar({ ...c, nome: nome.trim() }))
          }}
        />
      </label>
      <label className="campo">
        <span className="rotulo">Tema</span>
        <input
          value={tema}
          maxLength={80}
          placeholder="Fantasia sombria, cyberpunk, terror…"
          onChange={(e) => setTema(e.target.value)}
          onBlur={() => {
            if (tema.trim() !== c.tema) void alterarCampanha(c.id, { tema: tema.trim() }).then(() => aoMudar({ ...c, tema: tema.trim() }))
          }}
        />
      </label>
      <label className="campo">
        <span className="rotulo">Descrição</span>
        <textarea
          rows={3}
          value={descricao}
          maxLength={2000}
          placeholder="Do que se trata, onde começa, o que os jogadores precisam saber…"
          onChange={(e) => setDescricao(e.target.value)}
          onBlur={() => {
            if (descricao.trim() !== c.descricao)
              void alterarCampanha(c.id, { descricao: descricao.trim() }).then(() => aoMudar({ ...c, descricao: descricao.trim() }))
          }}
        />
      </label>
      <OpcaoXp c={c} aoMudar={aoMudar} />
      <OpcoesDeRegra c={c} aoMudar={aoMudar} />
      <p className="campo__ajuda">
        Sistema: <strong>{nomeDoSistema(c.sistema)}</strong>. Ele é escolhido ao criar a campanha e não muda.
      </p>
    </section>
  )
}

/** O XP automático: só liga (o banco não deixa desligar), então pede confirmação antes de gravar. */
function OpcaoXp({ c, aoMudar }: { c: MinhaCampanha; aoMudar: (c: MinhaCampanha) => void }) {
  const [confirmando, setConfirmando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [focarTexto, setFocarTexto] = useState(false)
  const texto = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (focarTexto && c.xp_automatico) {
      texto.current?.focus()
      setFocarTexto(false)
    }
  }, [focarTexto, c.xp_automatico])

  function fechar() {
    if (ocupado) return
    setConfirmando(false)
    setErro('')
  }

  async function ligar() {
    if (ocupado) return
    setOcupado(true)
    setErro('')
    try {
      await alterarCampanha(c.id, { xp_automatico: true })
      setConfirmando(false)
      setFocarTexto(true)
      aoMudar({ ...c, xp_automatico: true })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível ligar o XP automático.')
    } finally {
      setOcupado(false)
    }
  }

  if (c.xp_automatico)
    return (
      <p className="campo__ajuda" ref={texto} tabIndex={-1}>
        O XP automático está ligado e não desliga.
      </p>
    )
  if (c.sistema !== 'dnd5e') return null
  return (
    <div className="campo">
      <span className="rotulo">XP automático</span>
      <p className="campo__ajuda">Ao encerrar o combate, os monstros derrotados rendem XP aos jogadores. Não dá para desligar depois.</p>
      <div>
        <button type="button" className="botao" onClick={() => setConfirmando(true)}>
          Ligar o XP automático
        </button>
      </div>
      <Dialogo
        aberto={confirmando}
        titulo="Ligar o XP automático?"
        aoFechar={fechar}
        rodape={
          <>
            <button type="button" className="botao" onClick={fechar} disabled={ocupado}>
              Cancelar
            </button>
            <button type="button" className="botao botao--primario" onClick={() => void ligar()} disabled={ocupado}>
              {ocupado ? 'Ligando…' : 'Ligar'}
            </button>
          </>
        }
      >
        <p>Não dá para desligar depois. Ligar?</p>
        {erro && (
          <p className="aviso" role="alert">
            {erro}
          </p>
        )}
      </Dialogo>
    </div>
  )
}

function CampoImagem({ c, aoMudar }: { c: MinhaCampanha; aoMudar: (c: MinhaCampanha) => void }) {
  const [erro, setErro] = useState('')
  return (
    <>
      <CampoRetrato
        valor={c.imagem ?? undefined}
        nome={c.nome}
        rotulo="Imagem da campanha"
        ajuda="Opcional. Aparece para todos da mesa, no topo da campanha e na lista."
        lado={LADO_DA_IMAGEM}
        proporcao={3 / 4}
        aoMudar={(imagem) => {
          setErro('')
          alterarCampanha(c.id, { imagem: imagem ?? null })
            .then(() => aoMudar({ ...c, imagem: imagem ?? null }))
            .catch((e: Error) => setErro(e.message))
        }}
      />
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
    </>
  )
}

function MinhaFicha({ c, aoMudar }: { c: MinhaCampanha; aoMudar: (c: MinhaCampanha) => void }) {
  const personagens = usePersonagens()
  const livres = useFichasLivres()
  const modelos = useModelos()
  const [erro, setErro] = useState('')
  const personalizada = c.sistema === 'personalizada'
  const opcoes = (
    personalizada
      ? livres.map((f) => ({ id: f.id, texto: `${f.nome} · ${modelos.find((m) => m.id === f.modeloId)?.nome ?? 'modelo'}` }))
      : personagens.map((p) => ({ id: p.id, texto: `${p.nome} · nível ${p.nivel}` }))
  ).filter((o) => fichaServe(c.sistema, o.id))
  const atual = c.meuPersonagem
  const [ocupado, setOcupado] = useState(false)

  async function escolher(personagemId: string) {
    setOcupado(true)
    setErro('')
    try {
      // A ficha precisa estar na nuvem para o mestre ver.
      await sincronizar()
      await vincularPersonagem(c.id, personagemId || null)
      aoMudar({ ...c, meuPersonagem: personagemId || null })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível vincular.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <section className="bloco">
      <h2>Sua ficha nesta campanha</h2>
      <label className="campo">
        <span className="rotulo">Personagem</span>
        <select value={c.meuPersonagem ?? ''} onChange={(e) => void escolher(e.target.value)} disabled={ocupado}>
          <option value="">Nenhum</option>
          {opcoes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.texto}
            </option>
          ))}
          {atual && !opcoes.some((o) => o.id === atual) && <option value={atual}>Ficha que não está neste aparelho</option>}
        </select>
        <span className="campo__ajuda">
          Campanha {nomeDoSistema(c.sistema)}: {personalizada ? 'só entram fichas personalizadas' : 'só entram fichas de D&D 5e'}. O mestre vê esta
          ficha (sem poder mudar) e as rolagens feitas nela aparecem para a mesa.
        </span>
      </label>
      {opcoes.length === 0 && (
        <p className="suave">
          {personalizada ? (
            <>
              Você ainda não tem ficha personalizada. Crie uma no <a href={caminho.modelos()}>Construtor de fichas</a>.
            </>
          ) : (
            <>
              Você ainda não tem ficha de D&D 5e. <a href={caminho.criacao()}>Criar personagem</a>.
            </>
          )}
        </p>
      )}
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {c.meuPersonagem && (
        <div>
          <a className="botao" href={c.meuPersonagem.startsWith('livre-') ? caminho.livre(c.meuPersonagem) : caminho.ficha(c.meuPersonagem)}>
            Abrir a ficha
          </a>
        </div>
      )}
    </section>
  )
}

/** De quanto em quanto tempo a Mesa relê os recados enquanto algum está aguardando o aparelho do jogador. */
const INTERVALO_DOS_PENDENTES = 20_000

function Mesa({
  c,
  membros,
  erro,
  aoRemover,
  aoAtualizar,
  aoMudar,
}: {
  c: MinhaCampanha
  membros: MembroDaMesa[]
  erro: string
  aoRemover: () => void
  /** Relê a mesa (nível e XP de cada ficha). */
  aoAtualizar: () => Promise<void>
  aoMudar: (c: MinhaCampanha) => void
}) {
  const [removendo, setRemovendo] = useState<MembroDaMesa | null>(null)
  const comXp = c.souMestre && c.xp_automatico
  const liberacoes = c.souMestre ? regrasDeCampanha(c.sistema).liberacoes : []
  const comRecados = comXp || liberacoes.length > 0
  const pendentes = useCarga(() => (comRecados ? recadosPendentesDaCampanha(c.id) : Promise.resolve([])), [c.id, comRecados])
  const recarregarPendentes = pendentes.recarregar
  const temPendente = (pendentes.dados?.length ?? 0) > 0
  // O "aguardando" some quando o aparelho do jogador aplica o recado, e o XP da mesa acompanha: relê ao voltar para a aba
  // e, enquanto há recado pendente, de tempos em tempos.
  useEffect(() => {
    if (!comRecados) return
    const atualizar = () => {
      if (document.visibilityState !== 'visible') return
      void recarregarPendentes()
      void aoAtualizar()
    }
    document.addEventListener('visibilitychange', atualizar)
    window.addEventListener('focus', atualizar)
    const relogio = temPendente ? window.setInterval(atualizar, INTERVALO_DOS_PENDENTES) : undefined
    return () => {
      document.removeEventListener('visibilitychange', atualizar)
      window.removeEventListener('focus', atualizar)
      window.clearInterval(relogio)
    }
  }, [comRecados, temPendente, recarregarPendentes, aoAtualizar])
  return (
    <section className="bloco mesa-faixa" aria-labelledby="t-mesa">
      <div className="mesa-faixa__cabeca">
        <h2 id="t-mesa">Mesa</h2>
        {c.souMestre && <Convite c={c} aoMudar={aoMudar} />}
      </div>
      {erro && <p className="aviso">{erro}</p>}
      {comRecados && pendentes.erro && (
        <p className="aviso" role="alert">
          Não deu para conferir o que está aguardando os jogadores.{' '}
          <button type="button" className="botao botao--fantasma" onClick={() => void recarregarPendentes()}>
            Tentar de novo
          </button>
        </p>
      )}
      {membros.length === 0 && !erro && (
        <p className="suave">{c.souMestre ? 'Ninguém entrou ainda. Passe o código para os jogadores.' : 'Ninguém entrou ainda.'}</p>
      )}
      <ul className="mesa">
        {membros.map((m) => (
          <li key={m.usuario} className="mesa__membro">
            {retratoValido(m.retrato) ? (
              <img className="mesa__retrato" src={m.retrato} alt={`Foto de ${m.personagem_nome || m.apelido}`} />
            ) : (
              <span className="mesa__inicial" aria-hidden="true">
                {(m.apelido || m.personagem_nome || '?').trim()[0]?.toUpperCase()}
              </span>
            )}
            <span className="mesa__texto">
              <strong>{m.apelido || 'Jogador'}</strong>
              <span className="suave">
                {m.personagem_nome
                  ? [
                      m.personagem_nome,
                      m.sistema === 'livre'
                        ? m.modelo_nome && `Personalizada · ${m.modelo_nome}`
                        : [nomeDaRaca(m.raca), m.classe && `${nomeDaClasse(m.classe)} ${m.nivel ?? ''}`.trim()].filter(Boolean).join(' '),
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : 'sem ficha ainda'}
              </span>
            </span>
            {c.souMestre && (
              <AcoesDoMembro
                membro={m}
                campanhaId={c.id}
                comXp={comXp && !!m.personagem_id && m.sistema === 'dnd5e'}
                liberacoes={m.personagem_id && m.sistema === c.sistema ? liberacoes.filter((x) => x.valePara({ classe: m.classe })) : []}
                pendentes={pendentes.dados ?? []}
                aoMudar={pendentes.recarregar}
                antes={
                  m.personagem_id && (
                    <a
                      className="botao botao--fantasma botao--icone"
                      href={caminho.fichaMesa(c.id, m.personagem_id)}
                      aria-label={`Ver a ficha de ${m.apelido || m.personagem_nome}`}
                      title="Ver ficha"
                    >
                      <Icone nome="olho" />
                    </a>
                  )
                }
                depois={
                  <button
                    type="button"
                    className="botao botao--fantasma botao--icone"
                    onClick={() => setRemovendo(m)}
                    aria-label={`Remover ${m.apelido || m.personagem_nome || 'jogador'}`}
                    title="Remover da mesa"
                  >
                    <Icone nome="fechar" />
                  </button>
                }
              />
            )}
          </li>
        ))}
      </ul>
      <Dialogo
        aberto={!!removendo}
        titulo="Remover da mesa"
        aoFechar={() => setRemovendo(null)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setRemovendo(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--perigo"
              onClick={() => {
                if (removendo) void removerDaMesa(c.id, removendo.usuario).then(aoRemover)
                setRemovendo(null)
              }}
            >
              Remover
            </button>
          </>
        }
      >
        <p>A pessoa sai da campanha. A ficha dela continua na conta dela; ela pode voltar com o código.</p>
      </Dialogo>
    </section>
  )
}

export function CampoNotas({
  titulo,
  ajuda,
  inicial,
  salvar,
}: {
  titulo: string
  ajuda: string
  inicial: string
  salvar: (t: string) => Promise<void>
}) {
  const [texto, setTexto] = useState(inicial)
  const [estado, setEstado] = useState('')
  useEffect(() => setTexto(inicial), [inicial])
  return (
    <label className="campo">
      <span className="rotulo">{titulo}</span>
      <textarea
        rows={6}
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value)
          setEstado('')
        }}
        onBlur={() => {
          if (texto === inicial) return
          setEstado('Salvando…')
          salvar(texto)
            .then(() => setEstado('Salvo.'))
            .catch((e: Error) => setEstado(e.message))
        }}
      />
      <span className="campo__ajuda" aria-live="polite">
        {estado || ajuda}
      </span>
    </label>
  )
}

function Notas({ c }: { c: MinhaCampanha }) {
  return (
    <section className="bloco">
      <h2>Anotações</h2>
      {c.souMestre ? (
        <CampoNotas titulo="Da mesa" ajuda="Todos da campanha leem. Salva ao sair do campo." inicial={c.notas} salvar={(t) => salvarNotas(c.id, t)} />
      ) : c.notas ? (
        <p className="campanha__notas">{c.notas}</p>
      ) : (
        <p className="suave">O mestre ainda não escreveu nada.</p>
      )}
    </section>
  )
}

function hora(iso: string) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

/** As rolagens ao vivo ficam recolhidas: as mesas são presenciais e o foco da tela é a mesa e o combate. Só busca e escuta a nuvem depois de aberta. */
function Rolagens({ c }: { c: MinhaCampanha }) {
  const [aberta, setAberta] = useState(false)
  return (
    <details className="bloco rolagens-vivo" onToggle={(e) => setAberta(e.currentTarget.open)}>
      <summary>Rolagens ao vivo</summary>
      {aberta && <ListaDeRolagens c={c} />}
    </details>
  )
}

function ListaDeRolagens({ c }: { c: MinhaCampanha }) {
  const { dados, setDados, erro } = useCarga(() => rolagensRecentes(c.id), [c.id])

  useEffect(() => ouvirRolagens(c.id, (r) => setDados((atuais) => juntarRolagens(atuais ?? [], [r]))), [c.id, setDados])

  return (
    <>
      <p className="campo__ajuda">Rolagens feitas nas fichas vinculadas aparecem aqui na hora. As que você fizer nesta tela (botão Dados) também.</p>
      {c.souMestre && (dados?.length ?? 0) > 0 && (
        <button type="button" className="botao botao--fantasma" onClick={() => void limparRolagens(c.id).then(() => setDados([]))}>
          Limpar
        </button>
      )}
      {erro && <p className="aviso">{erro}</p>}
      {dados && dados.length === 0 && <p className="suave">Nenhuma rolagem ainda.</p>}
      <ol className="historico__lista" aria-live="polite">
        {(dados ?? []).map((r) => (
          <LinhaRolagem key={r.id} r={r} />
        ))}
      </ol>
    </>
  )
}

function LinhaRolagem({ r }: { r: RolagemDaMesa }) {
  const d = r.detalhe
  const extra = [d.modo === 'vantagem' ? 'vantagem' : d.modo === 'desvantagem' ? 'desvantagem' : '', d.critico ? 'crítico' : '']
    .filter(Boolean)
    .join(' · ')
  return (
    <li className="historico__item">
      <div className="historico__texto">
        <span className="historico__rotulo">
          <strong>{r.quem}</strong> · {r.rotulo || 'Rolagem'}
        </span>
        <span className="suave">
          {r.expressao}
          {extra && ` · ${extra}`} · {hora(r.criado_em)}
        </span>
        <DetalheDados r={{ ...d, expressao: r.expressao, rotulo: r.rotulo, total: r.total }} />
      </div>
      <span className={`historico__total numeros ${d.d20 === 20 ? 'e-max' : d.d20 === 1 ? 'e-min' : ''}`}>{r.total}</span>
    </li>
  )
}

function ZonaDePerigo({ c }: { c: MinhaCampanha }) {
  const [confirmando, setConfirmando] = useState(false)
  const [erro, setErro] = useState('')
  const acao = c.souMestre ? 'Apagar campanha' : 'Sair da campanha'
  return (
    <section className="bloco campanha__perigo">
      <div>
        <button type="button" className="botao botao--perigo" onClick={() => setConfirmando(true)}>
          {c.souMestre && <Icone nome="lixo" />}
          {acao}
        </button>
      </div>
      <Dialogo
        aberto={confirmando}
        titulo={acao}
        aoFechar={() => setConfirmando(false)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setConfirmando(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--perigo"
              onClick={() => {
                ;(c.souMestre ? apagarCampanha(c.id) : sairDaCampanha(c.id))
                  .then(() => {
                    // A resposta pode demorar: quem já foi para outra página não é puxado de volta.
                    if (window.location.hash.startsWith(caminho.campanha(c.id))) irPara(caminho.campanhas())
                  })
                  .catch((e: Error) => setErro(e.message))
              }}
            >
              {acao}
            </button>
          </>
        }
      >
        <p>
          {c.souMestre
            ? 'A campanha, as anotações e as rolagens somem para todos. As fichas dos jogadores continuam com eles.'
            : 'Você deixa a mesa e o mestre para de ver sua ficha. Dá para voltar com o código.'}
        </p>
        {erro && <p className="aviso">{erro}</p>}
      </Dialogo>
    </section>
  )
}
