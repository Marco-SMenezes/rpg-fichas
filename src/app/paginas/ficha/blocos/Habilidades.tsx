import { LIVROS, fonteDe, siglaDaPagina } from '../../../../regras/dnd5e/livros'
import { obterClasse } from '../../../../regras/dnd5e/dados'
import { useState } from 'react'
import { useLivrosDaFicha } from '../../../livros'
import type { PropsBloco } from '../contexto'
import { useRegrasDaCampanha } from '../useRegrasDaCampanha'

export function BlocoHabilidades({ p, f, atualizar }: PropsBloco) {
  const [editando, setEditando] = useState<string | null>(null)
  const ativos = useLivrosDaFicha(p, useRegrasDaCampanha(p.id, false).opcoes)
  // Regra opcional de livro (Tasha) só aparece com o livro ligado; o mestre decide se vale na mesa.
  // Uma regra em uso continua à vista mesmo se o livro for desligado, para dar para tirar.
  const emUso = new Set(p.opcionaisEmUso ?? [])
  const habilidades = f.habilidades.filter((h) => !h.opcional || ativos.includes(fonteDe(h)) || emUso.has(h.id))
  const daClasse = obterClasse(p.classeId).habilidades
  const temContas = (id: string) => {
    const h = daClasse.find((x) => x.id === id)
    return !!(h?.regras || h?.substitui?.length || h?.tira?.length)
  }
  const usar = (id: string, sim: boolean) =>
    atualizar({ ...p, opcionaisEmUso: sim ? [...new Set([...emUso, id])] : [...emUso].filter((x) => x !== id) })
  return (
    <>
      <p className="campo__ajuda">
        Os resumos são curtos e com palavras próprias. Para ter o texto completo, toque em “Meu texto” e copie do seu livro.
      </p>
      <ul className="habilidades">
        {habilidades.map((h) => {
          const texto = p.anotacoesHabilidades[h.id] ?? ''
          const aberto = editando === h.id
          return (
            <li key={h.id} className="habilidade">
              <div className="habilidade__cabeca">
                <h3>{h.nome}</h3>
                <span className="etiqueta">{h.opcional ? `${h.origem} · opcional (${LIVROS.find((l) => l.id === fonteDe(h))?.sigla ?? ''})` : h.origem}</span>
              </div>
              <p>{h.resumo}</p>
              {h.pagina != null && <p className="suave">{siglaDaPagina(h)}</p>}
              {h.opcional && (
                <>
                  <label className="alternar so-edicao">
                    <input type="checkbox" checked={emUso.has(h.id)} onChange={(e) => usar(h.id, e.target.checked)} />
                    Usar na ficha
                  </label>
                  {emUso.has(h.id) ? (
                    <p className="suave">
                      {temContas(h.id) ? 'Em uso: a ficha já faz as contas desta regra.' : 'Em uso: anote os efeitos à mão em “Meu texto”.'}
                      {!ativos.includes(fonteDe(h)) && ' O livro desta regra está desligado na campanha.'}
                    </p>
                  ) : (
                    temContas(h.id) && <p className="campo__ajuda so-edicao">Se o mestre liberar, marque para a ficha fazer as contas.</p>
                  )}
                </>
              )}
              {texto && !aberto && <p className="habilidade__texto">{texto}</p>}
              {aberto ? (
                <label className="campo">
                  <span className="rotulo">Meu texto</span>
                  <textarea
                    rows={6}
                    defaultValue={texto}
                    autoFocus
                    onBlur={(e) => {
                      atualizar({ ...p, anotacoesHabilidades: { ...p.anotacoesHabilidades, [h.id]: e.target.value.trim() } })
                      setEditando(null)
                    }}
                  />
                  <span className="campo__ajuda">Salva ao sair do campo.</span>
                </label>
              ) : (
                <button type="button" className="botao botao--fantasma habilidade__editar so-edicao" onClick={() => setEditando(h.id)}>
                  {texto ? 'Editar meu texto' : 'Meu texto'}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
