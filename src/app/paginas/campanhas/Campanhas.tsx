import { useRef, useState, type FormEvent } from 'react'
import { criarCampanha, entrarNaCampanha, listarCampanhas, mesaDaCampanha, type MinhaCampanha } from '../../../nuvem/campanhas'
import { LADO_DA_IMAGEM } from '../../../imagem/retrato'
import { CampoRetrato } from '../../componentes/CampoRetrato'
import { codigoValido, nomeDoSistema, SISTEMAS, type SistemaDaCampanha } from '../../../nuvem/mesa'
import { useFichasLivres } from '../../../universal/armazenamento'
import { nuvemConfigurada } from '../../../nuvem/config'
import { verificarConta } from '../../../nuvem/nuvem'
import { ConteudoConta } from '../../componentes/Conta'
import { Dialogo } from '../../componentes/Dialogo'
import { Icone } from '../../componentes/Icone'
import { Topo } from '../../componentes/Topo'
import { useNuvem, usePersonagens } from '../../estado'
import { caminho, irPara } from '../../rotas'
import { useCarga } from './usarCarga'

export function Campanhas() {
  const nuvem = useNuvem()
  const [entrando, setEntrando] = useState(false)
  const [criando, setCriando] = useState(false)
  const liberado = nuvemConfigurada && nuvem.status === 'logado' && nuvem.aprovado !== false
  return (
    <>
      <Topo />
      <main id="conteudo" tabIndex={-1} className="pagina campanhas">
        <div className="lista__cabeca">
          <div>
            <h1>Campanhas</h1>
            <p className="suave">O mestre cria a campanha e passa o código; cada jogador entra e escolhe a ficha.</p>
          </div>
          {liberado && (
            // Os dois jeitos de começar, juntos e com contorno: o roxo cheio fica para "Abrir campanha", no resumo.
            <div className="acoes">
              <button type="button" className="botao botao--contorno" onClick={() => setEntrando(true)}>
                <Icone nome="avancar" />
                Entrar com código
              </button>
              <button type="button" className="botao botao--contorno" onClick={() => setCriando(true)}>
                <Icone nome="mais" />
                Criar campanha
              </button>
            </div>
          )}
        </div>
        {!nuvemConfigurada ? (
          <section className="bloco campanhas__entrar">
            <h2>Falta ligar a nuvem</h2>
            <p>
              Campanhas juntam mestre e jogadores em aparelhos diferentes, então precisam de um servidor. Assim que o Supabase do Tomo for
              configurado, aqui aparecem o login e as campanhas: criar com código de convite, entrar pelo código, mesa com as fichas, rolagens ao vivo
              e anotações.
            </p>
            <p className="suave">Enquanto isso, personagens e dados funcionam normalmente neste aparelho.</p>
          </section>
        ) : nuvem.status === 'logado' && nuvem.aprovado === false ? (
          <section className="bloco campanhas__entrar">
            <h2>Aguardando aprovação</h2>
            <p>Seu pedido de conta foi enviado ao dono do Tomo. Assim que ele aprovar, as campanhas liberam aqui.</p>
            <div>
              <button type="button" className="botao" onClick={() => void verificarConta()}>
                Verificar de novo
              </button>
            </div>
          </section>
        ) : nuvem.status === 'logado' ? (
          <ListaCampanhas />
        ) : (
          <section className="bloco campanhas__entrar">
            <h2>Entre na sua conta</h2>
            <p className="suave">Campanhas ficam na nuvem, então precisam de uma conta.</p>
            <ConteudoConta />
          </section>
        )}
      </main>
      <Dialogo aberto={entrando} titulo="Entrar com código" aoFechar={() => setEntrando(false)}>
        <FormEntrar />
      </Dialogo>
      <Dialogo aberto={criando} titulo="Criar campanha" aoFechar={() => setCriando(false)}>
        <FormCriar naJanela />
      </Dialogo>
    </>
  )
}

function ListaCampanhas() {
  const { dados, erro, carregando } = useCarga(listarCampanhas, [])
  const [escolhidaId, setEscolhidaId] = useState<string | null>(() => lerSessao(CHAVE_ESCOLHIDA))
  const resumo = useRef<HTMLDivElement>(null)
  const escolhida = dados?.find((c) => c.id === escolhidaId) ?? dados?.[0]

  function escolher(id: string) {
    setEscolhidaId(id)
    guardarSessao(CHAVE_ESCOLHIDA, id)
    // No celular o resumo fica abaixo da lista: leva até ele.
    if (window.matchMedia('(max-width: 720px)').matches) {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      requestAnimationFrame(() => resumo.current?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' }))
    }
  }

  return (
    <>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {carregando && !dados && <p className="suave">Carregando…</p>}
      {/* Sem campanhas, criar é o primeiro passo: o formulário fica à vista. */}
      {dados && dados.length === 0 && (
        <>
          <p className="suave">Você ainda não está em nenhuma campanha.</p>
          <FormCriar />
        </>
      )}
      {dados && dados.length > 0 && escolhida && (
        <div className="grupo-tela">
          <div className="grupo-tela__coluna">
            <nav className="elenco" aria-label="Suas campanhas">
              <span className="elenco__rotulo" aria-hidden="true">
                Suas campanhas
              </span>
              <ul className="elenco__lista">
                {dados.map((c) => (
                  <LinhaCampanha key={c.id} c={c} escolhida={c.id === escolhida.id} aoEscolher={() => escolher(c.id)} />
                ))}
              </ul>
            </nav>
          </div>
          <div ref={resumo} className="grupo-tela__resumo" tabIndex={-1}>
            <ResumoCampanha key={escolhida.id} c={escolhida} />
          </div>
        </div>
      )}
    </>
  )
}

/** O que dizer de mim nesta campanha: mestre, ou a ficha com que jogo. */
function useMeuPapel(c: MinhaCampanha) {
  const lista = usePersonagens()
  const livres = useFichasLivres()
  const pj = lista.find((p) => p.id === c.meuPersonagem) ?? livres.find((f) => f.id === c.meuPersonagem)
  return c.souMestre ? 'Mestre' : pj ? `Jogando com ${pj.nome}` : 'Escolha a sua ficha'
}

function CapaMini({ c }: { c: MinhaCampanha }) {
  return c.imagem ? (
    <img className="retrato campanha-mini" src={c.imagem} alt="" />
  ) : (
    <span className="retrato retrato--vazio campanha-mini" aria-hidden="true">
      {c.nome.trim()[0]?.toUpperCase()}
    </span>
  )
}

function LinhaCampanha({ c, escolhida, aoEscolher }: { c: MinhaCampanha; escolhida: boolean; aoEscolher: () => void }) {
  const papel = useMeuPapel(c)
  return (
    <li>
      <button type="button" className="membro" aria-current={escolhida ? 'true' : undefined} onClick={aoEscolher}>
        <CapaMini c={c} />
        <span className="membro__texto">
          <span className="membro__nome">{c.nome}</span>
          <span className="membro__resumo">{[papel, nomeDoSistema(c.sistema)].join(' · ')}</span>
        </span>
      </button>
    </li>
  )
}

/** Resumo da campanha escolhida: capa, nome, etiquetas, descrição, a mesa e (para o mestre) o convite. */
function ResumoCampanha({ c }: { c: MinhaCampanha }) {
  const mesa = useCarga(() => mesaDaCampanha(c.id), [c.id])
  const papel = useMeuPapel(c)
  const [copiado, setCopiado] = useState(false)
  return (
    <article className="resumo-campanha" aria-labelledby="resumo-campanha-nome">
      {c.imagem && <img className="resumo-campanha__capa" src={c.imagem} alt={`Imagem da campanha ${c.nome}`} />}
      <div className="resumo-campanha__corpo">
        <header className="resumo-campanha__cabeca">
          <div>
            <h2 id="resumo-campanha-nome">{c.nome}</h2>
            <p className="campanha__etiquetas">
              <span className={`etiqueta-campanha${c.souMestre ? ' etiqueta-campanha--mestre' : ''}`}>{c.souMestre ? 'Você é o mestre' : papel}</span>
              <span className="etiqueta-campanha">{nomeDoSistema(c.sistema)}</span>
              {c.tema && <span className="etiqueta-campanha">{c.tema}</span>}
            </p>
          </div>
          <a className="botao botao--primario" href={caminho.campanha(c.id)}>
            Abrir campanha
          </a>
        </header>
        {c.descricao && <p className="campanha__descricao">{c.descricao}</p>}
        <div className="resumo-campanha__caixas">
          <section className="resumo-campanha__caixa" aria-labelledby="resumo-mesa">
            <p className="rotulo" id="resumo-mesa">
              Mesa{mesa.dados ? ` · ${mesa.dados.length} ${mesa.dados.length === 1 ? 'jogador' : 'jogadores'}` : ''}
            </p>
            {mesa.dados && mesa.dados.length === 0 && <p className="suave">Ninguém entrou ainda.</p>}
            <ul className="resumo-campanha__mesa">
              {(mesa.dados ?? []).map((m) => (
                <li key={m.usuario}>
                  <span className="retrato retrato--vazio" aria-hidden="true">
                    {(m.apelido || m.personagem_nome || '?').trim()[0]?.toUpperCase()}
                  </span>
                  <span>
                    <strong>{m.apelido || 'Jogador'}</strong>
                    <span className="suave">{m.personagem_nome ?? 'sem ficha ainda'}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          {c.souMestre && (
            <section className="resumo-campanha__caixa" aria-labelledby="resumo-convite">
              <p className="rotulo" id="resumo-convite">
                Convite
              </p>
              <span className="resumo-campanha__codigo numeros" translate="no">
                {c.codigo}
              </span>
              <p className="campo__ajuda">Os jogadores entram em Campanhas → Entrar com código.</p>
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
            </section>
          )}
        </div>
      </div>
    </article>
  )
}

const CHAVE_ESCOLHIDA = 'tomo:campanhas:escolhida'

function lerSessao(chave: string): string | null {
  try {
    return sessionStorage.getItem(chave) || null
  } catch {
    return null
  }
}

function guardarSessao(chave: string, valor: string) {
  try {
    sessionStorage.setItem(chave, valor)
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
}

function FormEntrar() {
  const [codigo, setCodigo] = useState('')
  const [apelido, setApelido] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!codigoValido(codigo)) {
      setErro('O código tem 6 letras e números.')
      return
    }
    setOcupado(true)
    setErro('')
    try {
      irPara(caminho.campanha(await entrarNaCampanha(codigo, apelido)))
    } catch (x) {
      setErro(x instanceof Error ? x.message : 'Não foi possível entrar.')
      setOcupado(false)
    }
  }

  return (
    <form className="campanhas__entrar-codigo" onSubmit={enviar}>
      <p className="suave">Peça o código ao mestre da mesa.</p>
      <label className="campo">
        <span className="rotulo">Código do mestre</span>
        <input
          className="conta__codigo"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.toUpperCase())}
          maxLength={8}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="K7M2QX"
          required
        />
      </label>
      <label className="campo">
        <span className="rotulo">Seu nome na mesa</span>
        <input value={apelido} onChange={(e) => setApelido(e.target.value)} maxLength={40} autoComplete="nickname" placeholder="Ana…" />
      </label>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      <div>
        <button type="submit" className="botao botao--primario" disabled={ocupado}>
          {ocupado ? 'Entrando…' : 'Entrar'}
        </button>
      </div>
    </form>
  )
}

function FormCriar({ naJanela = false }: { naJanela?: boolean }) {
  const [nome, setNome] = useState('')
  const [sistema, setSistema] = useState<SistemaDaCampanha>('dnd5e')
  const [tema, setTema] = useState('')
  const [descricao, setDescricao] = useState('')
  const [imagem, setImagem] = useState<string | undefined>()
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setOcupado(true)
    setErro('')
    try {
      irPara(caminho.campanha(await criarCampanha({ nome, sistema, tema, descricao, imagem: imagem ?? null })))
    } catch (x) {
      setErro(x instanceof Error ? x.message : 'Não foi possível criar.')
      setOcupado(false)
    }
  }

  return (
    <form className={`campanhas__criar${naJanela ? '' : ' bloco'}`} onSubmit={enviar}>
      {!naJanela && <h2>Criar campanha</h2>}
      <CampoRetrato
        valor={imagem}
        aoMudar={setImagem}
        nome={nome}
        rotulo="Imagem da campanha"
        ajuda="Opcional. Um mapa, uma arte, a capa… Aparece para todos da mesa."
        lado={LADO_DA_IMAGEM}
      />
      <label className="campo">
        <span className="rotulo">Nome</span>
        <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} required placeholder="A Mina Perdida…" />
      </label>
      <label className="campo">
        <span className="rotulo">Sistema</span>
        <select value={sistema} onChange={(e) => setSistema(e.target.value as SistemaDaCampanha)}>
          {SISTEMAS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </select>
        <span className="campo__ajuda">{SISTEMAS.find((s) => s.id === sistema)?.ajuda} Não dá para trocar depois.</span>
      </label>
      <label className="campo">
        <span className="rotulo">Tema</span>
        <input value={tema} onChange={(e) => setTema(e.target.value)} maxLength={80} placeholder="Fantasia sombria, cyberpunk, terror…" />
      </label>
      <label className="campo">
        <span className="rotulo">Descrição</span>
        <textarea
          rows={3}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          maxLength={2000}
          placeholder="Do que se trata, onde começa, o que os jogadores precisam saber…"
        />
      </label>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      <div>
        <button type="submit" className="botao" disabled={ocupado}>
          <Icone nome="mais" />
          {ocupado ? 'Criando…' : 'Criar como mestre'}
        </button>
      </div>
    </form>
  )
}
