import { useEffect, useMemo, useState } from 'react'
import { filtrarPorEtiqueta, type EtiquetaId } from '../../../anotacoes/etiquetas'
import { buscar } from '../../../anotacoes/busca'
import { listarTodasAnotacoes, type Anotacao } from '../../../nuvem/anotacoes'
import { listarCampanhas, type MinhaCampanha } from '../../../nuvem/campanhas'
import { nuvemConfigurada } from '../../../nuvem/config'
import { verificarConta } from '../../../nuvem/nuvem'
import { ConteudoConta } from '../../componentes/Conta'
import { EtiquetaDeAnotacao, FiltroDeEtiqueta } from '../../componentes/EtiquetaDeAnotacao'
import { Icone } from '../../componentes/Icone'
import { Topo } from '../../componentes/Topo'
import { useNuvem } from '../../estado'
import { caminho } from '../../rotas'
import { Anotacoes as AnotacoesPessoais } from '../campanhas/Anotacoes'
import { useCarga } from '../campanhas/usarCarga'

/** Aba Anotações da página principal: as anotações pessoais (sem campanha) e o caminho para as de cada campanha. */
export function PaginaDeAnotacoes({ nota = null }: { nota?: string | null }) {
  const nuvem = useNuvem()
  return (
    <>
      <Topo />
      <main id="conteudo" tabIndex={-1} className="pagina anotacoes-pagina">
        <div className="lista__cabeca">
          <div>
            <h1>Anotações</h1>
            <p className="suave">Suas anotações ficam aqui, só suas. Para uma anotação valer numa campanha, ligue-a a ela.</p>
          </div>
        </div>
        {!nuvemConfigurada ? (
          <section className="bloco">
            <h2>Falta ligar a nuvem</h2>
            <p className="suave">As anotações ficam na nuvem, junto com as campanhas.</p>
          </section>
        ) : nuvem.status === 'logado' && nuvem.aprovado === false ? (
          <section className="bloco">
            <h2>Aguardando aprovação</h2>
            <p>Seu pedido de conta foi enviado ao dono do Tomo. Assim que ele aprovar, as anotações liberam aqui.</p>
            <button type="button" className="botao" onClick={() => void verificarConta()}>
              Verificar de novo
            </button>
          </section>
        ) : nuvem.status === 'logado' ? (
          <Conteudo nota={nota} />
        ) : (
          <section className="bloco">
            <h2>Entre na sua conta</h2>
            <p className="suave">As anotações ficam na nuvem, então precisam de uma conta.</p>
            <ConteudoConta />
          </section>
        )}
      </main>
    </>
  )
}

/** Busca no título e no texto de todas as anotações: as pessoais e as das campanhas. */
function BuscaDeAnotacoes({ campanhas }: { campanhas: MinhaCampanha[] }) {
  const [termo, setTermo] = useState('')
  const [todas, setTodas] = useState<Anotacao[] | null>(null)
  const [erro, setErro] = useState('')
  const [etiqueta, setEtiqueta] = useState<EtiquetaId | null>(null)
  const ativa = termo.trim().length >= 2
  useEffect(() => {
    // Só baixa tudo quando a pessoa começa a buscar.
    if (!ativa || todas) return
    listarTodasAnotacoes()
      .then(setTodas)
      .catch((e: Error) => setErro(e.message))
  }, [ativa, todas])
  const achados = useMemo(() => (ativa && todas ? buscar(filtrarPorEtiqueta(todas, etiqueta), termo) : []), [ativa, todas, termo, etiqueta])
  const onde = (n: Anotacao) => (n.campanha_id ? (campanhas.find((c) => c.id === n.campanha_id)?.nome ?? 'Campanha') : 'Pessoal')
  return (
    <section className="bloco" aria-labelledby="t-anot-busca">
      <h2 id="t-anot-busca">Buscar nas anotações</h2>
      <label className="campo">
        <span className="rotulo">Palavra ou trecho</span>
        <input type="search" value={termo} onChange={(e) => setTermo(e.target.value)} autoComplete="off" placeholder="Nome, lugar, item…" />
      </label>
      <FiltroDeEtiqueta valor={etiqueta} aoMudar={setEtiqueta} />
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {ativa && todas && (
        <div aria-live="polite">
          <p className="suave">
            {achados.length === 0 ? 'Nada encontrado.' : `${achados.length} ${achados.length === 1 ? 'anotação' : 'anotações'}.`}
          </p>
          <ul className="busca-anotacoes">
            {achados.map(({ nota, trecho }) => (
              <li key={nota.id}>
                <a
                  className="arquivo"
                  href={nota.campanha_id ? caminho.campanha(nota.campanha_id, 'anotacoes', nota.id) : caminho.anotacoes(nota.id)}
                >
                  <span className="arquivo__nome">
                    {nota.titulo || 'Sem título'} <EtiquetaDeAnotacao id={nota.etiqueta} />
                  </span>
                  <span className="arquivo__conta">{onde(nota)}</span>
                  {trecho && <span className="arquivo__marca">{trecho}</span>}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function Conteudo({ nota }: { nota: string | null }) {
  const campanhas = useCarga(listarCampanhas, [])
  const lista = campanhas.dados ?? []
  return (
    <div className="anotacoes-pagina__corpo">
      <BuscaDeAnotacoes campanhas={lista} />
      <AnotacoesPessoais campanhas={lista} abrirNota={nota} />
      {lista.length > 0 && (
        <section className="bloco" aria-labelledby="t-anot-campanhas">
          <h2 id="t-anot-campanhas">Anotações das campanhas</h2>
          <ul className="arquivos">
            {lista.map((c) => (
              <li key={c.id}>
                <a className="arquivo" href={caminho.campanha(c.id, 'anotacoes')}>
                  <span className="arquivo__icone">
                    <Icone nome="mapa" tamanho={28} />
                  </span>
                  <span className="arquivo__nome">{c.nome}</span>
                  <span className="arquivo__marca">{c.souMestre ? 'Você é o mestre' : 'Você é jogador'}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
