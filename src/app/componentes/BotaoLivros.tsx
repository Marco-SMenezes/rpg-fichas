import { useState, useSyncExternalStore } from 'react'
import { assinarMeusLivros, ligarLivro, livrosLigaveis, meusLivros } from '../../armazenamento/meusLivros'
import { chaveDoLivro } from '../../regras/dnd5e/livros'
import { Dialogo } from './Dialogo'
import { Icone } from './Icone'

/** Escolhe os livros além do Livro do Jogador que valem neste aparelho. Só aparece quando existe algum. */
export function BotaoLivros() {
  const [aberto, setAberto] = useState(false)
  const ligados = useSyncExternalStore(assinarMeusLivros, meusLivros)
  const livros = livrosLigaveis()
  if (livros.length === 0) return null
  return (
    <>
      <button type="button" className="botao botao--fantasma botao--icone" onClick={() => setAberto(true)} aria-label="Meus livros">
        <Icone nome="livro" />
      </button>
      <Dialogo aberto={aberto} titulo="Meus livros" aoFechar={() => setAberto(false)}>
        <p className="ajuda">O Livro do Jogador está sempre ligado. Fichas em campanha também seguem os livros que o mestre ligou.</p>
        <div className="lista-opcoes">
          {livros.map((l) => (
            <label key={l.id} className="opcao">
              <input type="checkbox" checked={ligados[chaveDoLivro(l.id)] === true} onChange={(e) => ligarLivro(l.id, e.target.checked)} />
              <span>
                <strong>{l.nome}</strong>
              </span>
            </label>
          ))}
        </div>
      </Dialogo>
    </>
  )
}
