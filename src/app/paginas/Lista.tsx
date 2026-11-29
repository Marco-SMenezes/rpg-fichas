import { useMemo, useRef, useState } from 'react'
import { duplicarPersonagem, exportar, importar } from '../../armazenamento/personagens'
import { vidaDaFichaLivre } from '../../combate/regras'
import { calcularFicha } from '../../regras/dnd5e/motor/ficha'
import type { Personagem } from '../../regras/dnd5e/tipos'
import { Dialogo } from '../componentes/Dialogo'
import { Icone } from '../componentes/Icone'
import { Topo } from '../componentes/Topo'
import { useFichasLivres, useModelos } from '../../universal/armazenamento'
import type { FichaLivre, Modelo } from '../../universal/modelo'
import { ResumoFichaLivre, ResumoPersonagem } from '../componentes/ResumoPersonagem'
import { Retrato } from '../componentes/CampoRetrato'
import { personagens, useNuvem, usePersonagens } from '../estado'
import { caminho } from '../rotas'
import { baixarArquivo, nomeDeArquivo, resumoPersonagem } from '../util'

export function Lista() {
  const lista = usePersonagens()
  const livresDoAparelho = useFichasLivres()
  const modelosDoAparelho = useModelos()
  const conectado = useNuvem().status === 'logado'
  const entrada = useRef<HTMLInputElement>(null)
  const [mensagem, setMensagem] = useState('')
  const [excluindo, setExcluindo] = useState<Personagem | null>(null)
  const resumo = useRef<HTMLDivElement>(null)
  const itens = useMemo(() => itensDoGrupo(lista, livresDoAparelho, modelosDoAparelho), [lista, livresDoAparelho, modelosDoAparelho])
  const [escolhidoId, setEscolhidoId] = useState<string | null>(lerEscolhido)
  const escolhido = itens.find((it) => it.id === escolhidoId) ?? itens[0]

  function escolher(id: string) {
    setEscolhidoId(id)
    guardarEscolhido(id)
    // No celular o resumo fica abaixo da lista: leva até ele.
    if (window.matchMedia('(max-width: 720px)').matches) {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      requestAnimationFrame(() => resumo.current?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' }))
    }
  }

  async function aoEscolherArquivo(arquivo: File | undefined) {
    if (!arquivo) return
    const resultado = importar(await arquivo.text(), lista)
    if (!resultado.ok) {
      setMensagem(resultado.erro)
      return
    }
    personagens.adicionarVarios(resultado.personagens)
    const n = resultado.personagens.length
    setMensagem(n === 1 ? `${resultado.personagens[0]!.nome} importado.` : `${n} personagens importados.`)
  }

  return (
    <>
      <Topo />
      <main id="conteudo" tabIndex={-1} className="pagina lista">
        <div className="lista__cabeca">
          <div>
            <h1>Personagens</h1>
            <p className="suave">{conectado ? 'Salvos neste aparelho e na sua conta.' : 'Salvos neste aparelho.'}</p>
          </div>
          <div className="acoes">
            <button type="button" className="botao botao--fantasma" onClick={() => entrada.current?.click()}>
              <Icone nome="subir" />
              Importar
            </button>
            {lista.length > 1 && (
              <button
                type="button"
                className="botao botao--fantasma"
                onClick={() => baixarArquivo('tomo-personagens.json', exportar(lista))}
              >
                <Icone nome="baixar" />
                Exportar todos
              </button>
            )}
            <a className="botao botao--primario" href={caminho.criacao()}>
              <Icone nome="mais" />
              Novo personagem
            </a>
          </div>
          <input
            ref={entrada}
            type="file"
            accept="application/json,.json"
            className="visualmente-oculto"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void aoEscolherArquivo(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>

        <p className="lista__mensagem" role="status" aria-live="polite">
          {mensagem}
        </p>

        {lista.length === 0 && livresDoAparelho.length === 0 ? (
          <>
            <div className="vazio">
              <h2>Nenhum personagem ainda</h2>
              <p className="suave">
                A criação guiada leva uns cinco minutos: raça, classe, antecedente, atributos, perícias e equipamento. A
                ficha calcula o resto.
              </p>
              <a className="botao botao--primario" href={caminho.criacao()}>
                Criar o primeiro personagem
              </a>
            </div>
            <section className="bloco lista__livres" aria-labelledby="t-livres">
              <div className="bloco__cabeca">
                <h2 id="t-livres">Fichas personalizadas</h2>
                <a className="botao" href={caminho.modelos()}>
                  <Icone nome="grade" />
                  Construtor de fichas
                </a>
              </div>
              <p className="suave">Para outros sistemas: monte um modelo de ficha com seus campos, fórmulas e rolagens.</p>
            </section>
          </>
        ) : (
          <div className="grupo-tela">
            <div className="grupo-tela__coluna">
              <nav className="elenco" aria-label="Seu grupo">
                <span className="elenco__rotulo" aria-hidden="true">
                  Seu grupo
                </span>
                <ul className="elenco__lista">
                  {itens.map((it) => (
                    <li key={it.id}>
                      <button
                        type="button"
                        className="membro"
                        aria-current={it.id === escolhido?.id ? 'true' : undefined}
                        onClick={() => escolher(it.id)}
                      >
                        {it.tipo === 'dnd' ? (
                          <Retrato src={it.p.retrato} nome={it.nome} tamanho={48} />
                        ) : (
                          <span className="retrato retrato--vazio membro__livre" aria-hidden="true">
                            <Icone nome="grade" />
                          </span>
                        )}
                        <span className="membro__texto">
                          <span className="membro__nome">{it.nome}</span>
                          <span className="membro__resumo">{it.resumo}</span>
                        </span>
                        {it.vida && (
                          <span className={`membro__pv numeros${it.vida.pv / Math.max(1, it.vida.max) < 0.3 ? ' membro__pv--baixo' : ''}`}>
                            <b>
                              {it.vida.pv}/{it.vida.max}
                            </b>
                            PV
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
              <a className="botao botao--fantasma grupo-tela__construtor" href={caminho.modelos()}>
                <Icone nome="grade" />
                Construtor de fichas
              </a>
            </div>
            <div ref={resumo} className="grupo-tela__resumo" tabIndex={-1}>
              {escolhido?.tipo === 'dnd' ? (
                <ResumoPersonagem
                  p={escolhido.p}
                  aoDuplicar={() => {
                    const copia = personagens.salvar(duplicarPersonagem(escolhido.p))
                    setMensagem(`${copia.nome} criado.`)
                  }}
                  aoExportar={() => baixarArquivo(`${nomeDeArquivo(escolhido.p.nome)}.json`, exportar([escolhido.p]))}
                  aoExcluir={() => setExcluindo(escolhido.p)}
                />
              ) : escolhido?.tipo === 'livre' ? (
                <ResumoFichaLivre f={escolhido.f} modelo={escolhido.modelo} />
              ) : null}
            </div>
          </div>
        )}
      </main>

      <Dialogo
        aberto={!!excluindo}
        titulo="Excluir personagem"
        aoFechar={() => setExcluindo(null)}
        rodape={
          <>
            <button type="button" className="botao" onClick={() => setExcluindo(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao--perigo"
              onClick={() => {
                if (!excluindo) return
                personagens.excluir(excluindo.id)
                setMensagem(`${excluindo.nome} excluído.`)
                setExcluindo(null)
              }}
            >
              <Icone nome="lixo" />
              Excluir
            </button>
          </>
        }
      >
        <p>
          <strong>{excluindo?.nome}</strong> será apagado deste aparelho. Se quiser guardar uma cópia, exporte antes.
        </p>
      </Dialogo>
    </>
  )
}

type ItemDoGrupo = { id: string; nome: string; resumo: string; vida: { pv: number; max: number } | null } & (
  | { tipo: 'dnd'; p: Personagem }
  | { tipo: 'livre'; f: FichaLivre; modelo: Modelo | undefined }
)

/** Os personagens de D&D e as fichas personalizadas numa lista só, na ordem em que estão guardados. */
function itensDoGrupo(lista: Personagem[], livres: FichaLivre[], modelos: Modelo[]): ItemDoGrupo[] {
  const dnd: ItemDoGrupo[] = lista.map((p) => {
    const ficha = calcularFicha(p)
    return { tipo: 'dnd', id: p.id, nome: p.nome, resumo: resumoPersonagem(p), vida: { pv: p.estado.pvAtual, max: ficha.pvMaximo }, p }
  })
  const outros: ItemDoGrupo[] = livres.map((f) => {
    const modelo = modelos.find((m) => m.id === f.modeloId)
    return {
      tipo: 'livre',
      id: f.id,
      nome: f.nome,
      resumo: `Personalizada · ${modelo?.nome ?? 'Modelo excluído'}`,
      vida: modelo ? vidaDaFichaLivre(modelo, f) : null,
      f,
      modelo,
    }
  })
  return [...dnd, ...outros]
}

const CHAVE_ESCOLHIDO = 'tomo:lista:escolhido'

function lerEscolhido(): string | null {
  try {
    return sessionStorage.getItem(CHAVE_ESCOLHIDO)
  } catch {
    return null
  }
}

function guardarEscolhido(id: string) {
  try {
    sessionStorage.setItem(CHAVE_ESCOLHIDO, id)
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
}
