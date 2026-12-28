import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { meusMonstros, useMeusMonstros } from '../../../bestiario/meus'
import { entraNoCombate, PAPEIS, papelDe, type PapelDePersonagem } from '../../../bestiario/papeis'
import { filtrarMonstros, TIPOS_DE_MONSTRO } from '../../../regras/dnd5e/dados/monstros/busca'
import { monstrosDosLivros } from '../../../regras/dnd5e/dados/monstros/dosLivros'
import type { Monstro } from '../../../regras/dnd5e/dados/monstros/tipos'
import { aoMudarOsLivros } from '../../../nuvem/livros'
import { BlocoMonstro } from '../../componentes/BlocoMonstro'
import { CampoRetrato } from '../../componentes/CampoRetrato'
import { Dialogo } from '../../componentes/Dialogo'
import { RetratoDeMonstro } from '../../componentes/IconeDeMonstro'
import { comFoto, fotosDeMonstros, useFotosDeMonstros } from '../../../bestiario/fotos'
import { Icone } from '../../componentes/Icone'
import { Topo } from '../../componentes/Topo'
import { caminho, irPara } from '../../rotas'
import { useTelaLarga } from '../../useTelaLarga'
import { CREDITO_SRD, SeletorOrdem, useMonstrosSRD, type OrdemDeMonstros } from '../Guia'

/** 'livro': o Livro dos Monstros 2024, que só existe para quem tem a conta com o livro na nuvem. */
type Origem = 'meus' | 'srd' | 'livro'

/** A etiqueta do papel de um personagem do mestre: Inimigo vermelha, Aliado verde, NPC cinza. */
export function EtiquetaDePapel({ papel }: { papel: PapelDePersonagem }) {
  const nome = PAPEIS.find((p) => p.id === papel)?.nome ?? 'Inimigo'
  return <span className={papel === 'npc' ? 'etiqueta' : `etiqueta etiqueta--${papel}`}>{nome}</span>
}

/** Os monstros de livro que este aparelho já tem (mudam quando o download da nuvem chega). */
const useMonstrosDeLivro = () => useSyncExternalStore(aoMudarOsLivros, monstrosDosLivros)

/**
 * Lista pesquisável de monstros (meus, do SRD e do livro). Sem `aoEscolher`, é a página do bestiário;
 * com ele, serve para escolher um monstro (o combate usa assim, dentro de um diálogo).
 */
export function SeletorDeMonstro({
  aoEscolher,
  soMeus = false,
  soSrd = false,
  paraCombate = false,
}: {
  aoEscolher?: (m: Monstro) => void
  soMeus?: boolean
  soSrd?: boolean
  /** Dentro do combate só entram os personagens que entram no combate; o NPC nunca aparece. */
  paraCombate?: boolean
}) {
  const todos = useMeusMonstros()
  const meus = useMemo(() => (paraCombate ? todos.filter(entraNoCombate) : todos), [todos, paraCombate])
  const { lista: srd, erro } = useMonstrosSRD()
  const deLivro = useMonstrosDeLivro()
  const [origem, setOrigem] = useState<Origem>(soSrd ? 'srd' : meus.length || soMeus ? 'meus' : 'srd')
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState('')
  const [papel, setPapel] = useState<PapelDePersonagem | ''>('')
  const [ordem, setOrdem] = useState<OrdemDeMonstros>('nome')
  const [aberto, setAberto] = useState<string | null>(null)
  const telaLarga = useTelaLarga()
  const fotos = useFotosDeMonstros()
  const [pondoFoto, setPondoFoto] = useState<Monstro | null>(null)
  const fonte = useMemo(
    () => (origem === 'meus' ? meus : (origem === 'livro' ? deLivro : (srd ?? [])).map((m) => comFoto(m, fotos))),
    [origem, meus, srd, deLivro, fotos],
  )
  const achados = useMemo(() => {
    const filtrados = filtrarMonstros(fonte, { termo: busca, tipo, ndMin: null, ndMax: null, ordem })
    return origem === 'meus' && papel ? filtrados.filter((m) => papelDe(m) === papel) : filtrados
  }, [fonte, busca, tipo, ordem, origem, papel])
  // No Elenco em tela larga a ficha fica ao lado da lista, sempre com alguém à mostra.
  const lado = telaLarga && soMeus && !aoEscolher
  const aoLado = lado ? (achados.find((m) => m.id === aberto) ?? achados[0]) : undefined
  const colunas = !soMeus && !aoEscolher
  const ficha = useRef<HTMLElement>(null)
  // Escolheu alguém lá embaixo na lista: a página volta até o começo da ficha dele.
  useEffect(() => {
    const el = ficha.current
    if (aberto && el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' })
  }, [aberto])

  return (
    <div className="bestiario">
      {!soMeus && (!soSrd || deLivro.length > 0) && (
        <div className="segmentos segmentos--cheio" role="group" aria-label="Origem">
          {!soSrd && (
            <button type="button" aria-pressed={origem === 'meus'} onClick={() => setOrigem('meus')}>
              Elenco ({meus.length})
            </button>
          )}
          <button type="button" aria-pressed={origem === 'srd'} onClick={() => setOrigem('srd')}>
            SRD ({srd?.length ?? '…'})
          </button>
          {deLivro.length > 0 && (
            <button type="button" aria-pressed={origem === 'livro'} onClick={() => setOrigem('livro')}>
              LdM 2024 ({deLivro.length})
            </button>
          )}
        </div>
      )}
      <div className={`compendio__filtros${aoEscolher ? ' compendio__filtros--escolher' : origem === 'meus' ? ' compendio__filtros--quatro' : ''}`}>
        <label className="campo">
          <span className="rotulo">Buscar</span>
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome em português ou inglês…"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        {origem === 'meus' && (
          <label className="campo">
            <span className="rotulo">Papel</span>
            <select value={papel} onChange={(e) => setPapel(e.target.value as PapelDePersonagem | '')}>
              <option value="">Todos</option>
              {PAPEIS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </label>
        )}
        <SeletorOrdem valor={ordem} aoMudar={setOrdem} />
        <label className="campo">
          <span className="rotulo">Tipo</span>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="">Todos</option>
            {TIPOS_DE_MONSTRO.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>

      {origem === 'srd' && erro && <p className="aviso">{erro}</p>}
      {origem === 'srd' && !srd && !erro && <p className="suave">Carregando monstros…</p>}
      {origem === 'meus' && meus.length === 0 && (
        <p className="suave">Você ainda não tem personagens próprios. Crie um, importe um arquivo ou copie um monstro do SRD.</p>
      )}

      <div className={lado ? 'elenco-lado' : undefined}>
        <ul className={`lista__itens${colunas ? ' lista__itens--colunas' : ''}`}>
          {achados.map((m) => (
            <li key={m.id} className="bestiario__item bestiario__item--na-linha">
              <div className="pj">
                <button
                  type="button"
                  className="pj__link bestiario__abrir"
                  aria-expanded={lado ? undefined : aberto === m.id}
                  aria-current={aoLado?.id === m.id ? 'true' : undefined}
                  onClick={() => setAberto(!lado && aberto === m.id ? null : m.id)}
                >
                  <span className="bestiario__imagem" aria-hidden="true">
                    <RetratoDeMonstro foto={m.foto} tipo={m.tipo} nome={m.nome} tamanho={48} />
                  </span>
                  <span className="pj__texto">
                    <span className="pj__nome">{m.nome}</span>
                    <span className="pj__resumo">
                      {m.origem === 'meu' && <EtiquetaDePapel papel={papelDe(m)} />} ND {m.nd} · {m.tipo || 'Sem tipo'} · CA {m.ca} · PV {m.pv}
                    </span>
                  </span>
                </button>
                <div className="pj__acoes">
                  {aoEscolher ? (
                    <button type="button" className="botao botao--primario" onClick={() => aoEscolher(m)}>
                      Escolher
                    </button>
                  ) : m.origem === 'meu' ? (
                    <a className="botao" href={caminho.monstro(m.id)}>
                      <Icone nome="ajustes" />
                      <span className="bestiario__editar">Editar</span>
                    </a>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="botao botao--icone"
                        onClick={() => setPondoFoto(m)}
                        aria-label={`Foto de ${m.nome}`}
                        title="Pôr foto"
                      >
                        <Icone nome="foto" />
                      </button>
                      <button
                        type="button"
                        className="botao botao--icone"
                        title="Copiar para o elenco"
                        onClick={() => irPara(caminho.monstro(meusMonstros.copiar(m).id))}
                        aria-label={`Copiar ${m.nome} para o elenco`}
                      >
                        <Icone nome="copiar" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              {!lado && aberto === m.id && (
                <div className="bestiario__bloco">
                  <BlocoMonstro m={m} />
                </div>
              )}
            </li>
          ))}
        </ul>
        {aoLado && (
          <section key={aoLado.id} ref={ficha} className="elenco-lado__ficha bestiario__bloco" aria-label={`Ficha de ${aoLado.nome}`}>
            <BlocoMonstro
              m={aoLado}
              painel={{
                papel: PAPEIS.find((p) => p.id === papelDe(aoLado))?.nome ?? 'Inimigo',
                acao: (
                  <a className="botao" href={caminho.monstro(aoLado.id)}>
                    <Icone nome="ajustes" />
                    Editar
                  </a>
                ),
              }}
            />
          </section>
        )}
      </div>
      {origem === 'srd' && srd && <p className="suave compendio__credito">{CREDITO_SRD}</p>}
      <Dialogo aberto={!!pondoFoto} titulo={pondoFoto ? `Foto · ${pondoFoto.nome}` : 'Foto'} aoFechar={() => setPondoFoto(null)}>
        {pondoFoto && (
          <>
            <p className="suave">A foto fica na sua conta e aparece no bestiário, no Guia e no combate. Sem foto, aparece o ícone do tipo.</p>
            <CampoRetrato
              valor={fotos[pondoFoto.id]}
              nome={pondoFoto.nome}
              rotulo="Foto do monstro"
              ajuda="A imagem é reduzida no aparelho antes de salvar."
              aoMudar={(foto) => (foto ? fotosDeMonstros.definir(pondoFoto.id, foto) : fotosDeMonstros.remover(pondoFoto.id))}
            />
          </>
        )}
      </Dialogo>
    </div>
  )
}

export function Bestiario() {
  const temLivro = useMonstrosDeLivro().length > 0
  return (
    <>
      <Topo voltarPara={caminho.guia()} titulo="Bestiário" />
      <main id="conteudo" tabIndex={-1} className="pagina lista">
        <div className="lista__cabeca">
          <div>
            <h1>Bestiário</h1>
            <p className="suave">
              {temLivro ? 'Os monstros do SRD e do Livro dos Monstros 2024.' : 'Os monstros do SRD.'} Copie um para os seus personagens para ajustar e
              usar na campanha.
            </p>
          </div>
          <div className="acoes">
            <a className="botao" href={caminho.meusPersonagens()}>
              <Icone nome="grade" />
              Elenco
            </a>
          </div>
        </div>
        <SeletorDeMonstro soSrd />
      </main>
    </>
  )
}
