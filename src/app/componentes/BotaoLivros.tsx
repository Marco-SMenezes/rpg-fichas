import { useState, useSyncExternalStore } from 'react'
import { assinarMeusLivros, ligarLivro, livrosLigaveis, meusLivros } from '../../armazenamento/meusLivros'
import { LIVROS, chaveDoLivro } from '../../regras/dnd5e/livros'
import { Dialogo } from './Dialogo'
import { Icone } from './Icone'

/** Livros além do Livro do Jogador que podem ser ligados, e quais deles estão ligados neste aparelho. */
function useMeusLivros() {
  const ligados = useSyncExternalStore(assinarMeusLivros, meusLivros)
  const livros = livrosLigaveis()
  const escolhidos = livros.filter((l) => ligados[chaveDoLivro(l.id)] === true)
  return { livros, ligados, escolhidos }
}

const AJUDA =
  'O Livro do Jogador está sempre ligado. Os livros marcados aqui liberam subclasses, magias e outras opções na criação e nas fichas fora de campanha. Fichas em campanha também seguem os livros que o mestre ligou.'

/** Caixas que ligam e desligam os livros deste aparelho. */
function ListaDeLivros() {
  const { livros, ligados } = useMeusLivros()
  return (
    <div className="lista-opcoes">
      {livros.map((l) => (
        <label key={l.id} className="opcao">
          <input type="checkbox" checked={ligados[chaveDoLivro(l.id)] === true} onChange={(e) => ligarLivro(l.id, e.target.checked)} />
          <span className="opcao__texto">
            <span className="opcao__titulo">{l.nome}</span>
            <span className="opcao__detalhe">Sigla nas páginas: {l.sigla}</span>
          </span>
        </label>
      ))}
    </div>
  )
}

/** Janela com a escolha dos livros. */
function DialogoLivros({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  return (
    <Dialogo aberto={aberto} titulo="Meus livros" aoFechar={aoFechar}>
      <p className="campo__ajuda">{AJUDA}</p>
      <ListaDeLivros />
    </Dialogo>
  )
}

/** Botão do topo, com o nome e quantos livros extras estão ligados. Só aparece quando existe algum livro para ligar. */
export function BotaoLivros() {
  const [aberto, setAberto] = useState(false)
  const { livros, escolhidos } = useMeusLivros()
  if (livros.length === 0) return null
  const resumo = escolhidos.length === 0 ? 'só o Livro do Jogador' : `${escolhidos.length} além do Livro do Jogador`
  return (
    <>
      <button type="button" className="botao botao--fantasma botao-livros" onClick={() => setAberto(true)} aria-label={`Livros, ${resumo}`}>
        <Icone nome="livro" />
        <span className="botao-livros__nome">Livros</span>
        {escolhidos.length > 0 && <span className="botao-livros__conta numeros">+{escolhidos.length}</span>}
      </button>
      <DialogoLivros aberto={aberto} aoFechar={() => setAberto(false)} />
    </>
  )
}

/**
 * Livros na criação de personagem. No primeiro passo a escolha fica aberta, antes de raça e classe, para quem não conhece o
 * site saber que existem outros livros; nos passos seguintes vira uma faixa com os livros em uso e o botão de mudar.
 */
export function FaixaLivros({ aberta = false }: { aberta?: boolean }) {
  const [aberto, setAberto] = useState(false)
  const { livros, escolhidos } = useMeusLivros()
  if (livros.length === 0) return null
  if (aberta) {
    return (
      <section className="faixa-livros faixa-livros--aberta" aria-labelledby="faixa-livros-titulo">
        <h2 id="faixa-livros-titulo" className="faixa-livros__titulo">
          <Icone nome="livro" />
          Quais livros esta ficha vai usar?
        </h2>
        <p className="campo__ajuda">
          O Livro do Jogador está sempre ligado. Marque os outros livros antes de seguir: subclasses, magias e outras opções dos livros
          desmarcados não aparecem nos próximos passos. Fichas em campanha também seguem os livros que o mestre ligou.
        </p>
        <ListaDeLivros />
      </section>
    )
  }
  const base = LIVROS.find((l) => l.base)?.nome ?? 'Livro do Jogador'
  const nomes = [base, ...escolhidos.map((l) => l.nome)]
  return (
    <section className="faixa-livros" aria-label="Livros desta ficha">
      <Icone nome="livro" />
      <p className="faixa-livros__texto">
        <span className="rotulo">Livros em uso</span>
        <span className="faixa-livros__nomes">{nomes.join(' · ')}</span>
      </p>
      <button type="button" className="botao" onClick={() => setAberto(true)}>
        Mudar livros
      </button>
      <DialogoLivros aberto={aberto} aoFechar={() => setAberto(false)} />
    </section>
  )
}
