import { useState, type FormEvent, type CSSProperties } from 'react'
import { criarCampanha, entrarNaCampanha, listarCampanhas, type MinhaCampanha } from '../../../nuvem/campanhas'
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
import { CORES_DA_CAPA, ESTILOS_DA_CAPA, gravarCapa, matizDaCapa, useCapa, type Capa } from '../../../estante/capa'
import { useNuvem, usePersonagens } from '../../estado'
import { caminho, irPara } from '../../rotas'
import { useCarga } from './usarCarga'

export function Campanhas() {
  const nuvem = useNuvem()
  const [entrando, setEntrando] = useState(false)
  const [criando, setCriando] = useState(false)
  return (
    <>
      <Topo />
      <main id="conteudo" tabIndex={-1} className="pagina campanhas">
        <div className="lista__cabeca">
          <div>
            <h1>Campanhas</h1>
            <p className="suave">O mestre cria a campanha e passa o código; cada jogador entra e escolhe a ficha.</p>
          </div>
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
          <Estante aoCriar={() => setCriando(true)} aoEntrar={() => setEntrando(true)} />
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
        <FormCriar />
      </Dialogo>
    </>
  )
}

/**
 * As campanhas como uma estante: cada uma é um livro, com a capa em pé e o nome embaixo. Uma prateleira para as
 * mesas que você mestra (com a capa de criar) e outra para as que você joga (com a de entrar com código).
 */
function Estante({ aoCriar, aoEntrar }: { aoCriar: () => void; aoEntrar: () => void }) {
  const { dados, erro, carregando } = useCarga(listarCampanhas, [])
  const mestra = (dados ?? []).filter((c) => c.souMestre)
  const joga = (dados ?? []).filter((c) => !c.souMestre)
  return (
    <>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {carregando && !dados && <p className="suave">Carregando…</p>}
      {dados && (
        <div className="estante">
          <section className="prateleira" aria-labelledby="t-mestra">
            <h2 id="t-mestra">Você mestra</h2>
            <p className="suave">{mestra.length ? 'As mesas que você conduz.' : 'Crie uma campanha e passe o código para os jogadores.'}</p>
            <ul className="prateleira__livros">
              {mestra.map((c) => (
                <Livro key={c.id} c={c} />
              ))}
              <li>
                <button type="button" className="livro livro--acao" onClick={aoCriar}>
                  <span className="livro__capa">
                    <Icone nome="mais" tamanho={30} />
                    Criar campanha
                  </span>
                </button>
              </li>
            </ul>
          </section>
          <section className="prateleira" aria-labelledby="t-joga">
            <h2 id="t-joga">Você joga</h2>
            <p className="suave">{joga.length ? 'As mesas em que você entrou.' : 'Peça o código ao mestre da mesa para entrar.'}</p>
            <ul className="prateleira__livros">
              {joga.map((c) => (
                <Livro key={c.id} c={c} />
              ))}
              <li>
                <button type="button" className="livro livro--acao" onClick={aoEntrar}>
                  <span className="livro__capa">
                    <Icone nome="avancar" tamanho={30} />
                    Entrar com código
                  </span>
                </button>
              </li>
            </ul>
          </section>
        </div>
      )}
    </>
  )
}

/**
 * Um livro da estante: a capa com o nome da história impresso, a lombada, a moldura dourada e as páginas aparecendo ao
 * lado. Com imagem, ela vira a arte da capa. Quem mestra a campanha leva a fita marcadora. Tocar abre a campanha.
 */
function Livro({ c }: { c: MinhaCampanha }) {
  const lista = usePersonagens()
  const livres = useFichasLivres()
  const capa = useCapa(c.id)
  const [pintando, setPintando] = useState(false)
  const pj = lista.find((p) => p.id === c.meuPersonagem) ?? livres.find((f) => f.id === c.meuPersonagem)
  const linha = c.souMestre ? [nomeDoSistema(c.sistema), c.tema].filter(Boolean).join(' · ') : pj ? `com ${pj.nome}` : 'escolha a sua ficha'
  return (
    <li className="livro__item">
      <a className="livro" href={caminho.campanha(c.id)}>
        <CapaDoLivro nome={c.nome} imagem={c.imagem} capa={capa} mestre={c.souMestre} />
        <span className="livro__linha">{linha}</span>
      </a>
      <button type="button" className="livro__pincel" aria-label={`Mudar a capa de ${c.nome}`} onClick={() => setPintando(true)}>
        <Icone nome="paleta" tamanho={16} />
      </button>
      <Dialogo
        aberto={pintando}
        titulo="Capa do livro"
        aoFechar={() => setPintando(false)}
        rodape={
          <button type="button" className="botao botao--primario" onClick={() => setPintando(false)}>
            Pronto
          </button>
        }
      >
        <EditorDaCapa c={c} capa={capa} />
      </Dialogo>
    </li>
  )
}

/** A capa em si: serve para a estante e para a prévia da janela de personalizar. */
function CapaDoLivro({ nome, imagem, capa, mestre }: { nome: string; imagem: string | null | undefined; capa: Capa; mestre: boolean }) {
  const couro = capa.estilo === 'couro'
  return (
    <span className={`livro__capa${couro ? ' livro__capa--couro' : ''}`} style={{ '--matiz': matizDaCapa(capa, nome) } as CSSProperties}>
      <span className="livro__paginas" aria-hidden="true" />
      <span className={`livro__frente${imagem ? ' livro__frente--arte' : ''}`}>
        {imagem && <img src={imagem} alt="" />}
        <span className="livro__lombada" aria-hidden="true" />
        {couro ? (
          <>
            <span className="livro__cinta" aria-hidden="true" />
            <span className="livro__canto livro__canto--a" aria-hidden="true" />
            <span className="livro__canto livro__canto--b" aria-hidden="true" />
            <span className="livro__etiqueta">
              <span className="livro__titulo">{nome}</span>
            </span>
          </>
        ) : (
          <>
            <span className="livro__moldura" aria-hidden="true" />
            <span className="livro__titulo">{nome}</span>
            <span className="livro__enfeite" aria-hidden="true" />
          </>
        )}
      </span>
      {mestre && <span className="livro__fita" aria-hidden="true" title="Você é o mestre" />}
    </span>
  )
}

/** Escolhe o estilo e a cor do livro. Vale só neste aparelho. */
function EditorDaCapa({ c, capa }: { c: MinhaCampanha; capa: Capa }) {
  const matiz = matizDaCapa(capa, c.nome)
  return (
    <div className="capa-editor">
      <div className="capa-editor__previa">
        <div className="livro">
          <CapaDoLivro nome={c.nome} imagem={c.imagem} capa={capa} mestre={c.souMestre} />
        </div>
      </div>
      <fieldset className="capa-editor__grupo">
        <legend className="rotulo">Estilo</legend>
        <div className="segmentos">
          {ESTILOS_DA_CAPA.map((e) => (
            <button key={e.id} type="button" aria-pressed={capa.estilo === e.id} onClick={() => gravarCapa(c.id, { ...capa, estilo: e.id })}>
              {e.nome}
            </button>
          ))}
        </div>
        <p className="campo__ajuda">{ESTILOS_DA_CAPA.find((e) => e.id === capa.estilo)?.ajuda}</p>
      </fieldset>
      <fieldset className="capa-editor__grupo">
        <legend className="rotulo">Cor</legend>
        <div className="capa-editor__cores">
          {CORES_DA_CAPA.map((cor) => (
            <button
              key={cor.matiz}
              type="button"
              className="capa-editor__cor"
              style={{ '--matiz': cor.matiz } as CSSProperties}
              aria-label={cor.nome}
              aria-pressed={capa.matiz === cor.matiz}
              onClick={() => gravarCapa(c.id, { ...capa, matiz: cor.matiz })}
            />
          ))}
        </div>
        <label className="campo">
          <span className="rotulo">Qualquer tom</span>
          <input
            type="range"
            min={0}
            max={359}
            value={matiz}
            aria-label="Tom da cor"
            className="capa-editor__tom"
            onChange={(e) => gravarCapa(c.id, { ...capa, matiz: Number(e.target.value) })}
          />
        </label>
        <button type="button" className="botao botao--fantasma" disabled={capa.matiz === null} onClick={() => gravarCapa(c.id, { ...capa, matiz: null })}>
          Cor automática (pelo nome)
        </button>
      </fieldset>
    </div>
  )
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

function FormCriar() {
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
    <form className="campanhas__criar" onSubmit={enviar}>
      <CampoRetrato
        valor={imagem}
        aoMudar={setImagem}
        nome={nome}
        rotulo="Imagem da campanha"
        ajuda="Opcional. Um mapa, uma arte, a capa… Aparece para todos da mesa."
        lado={LADO_DA_IMAGEM}
        proporcao={3 / 4}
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
