import { useState } from 'react'
import { adicionarFavorita, gravarFavoritas, lerFavoritas, removerFavorita, type RolagemFavorita } from '../../rolagem/favoritas'
import { Icone } from './Icone'

const novoId = () => `fav-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

/** Rolagens que a pessoa salvou (ataque da espada, dano, iniciativa…): um toque rola. */
export function RolagensFavoritas({ aoRolar }: { aoRolar: (expressao: string, nome: string) => void }) {
  const [lista, setLista] = useState<RolagemFavorita[]>(lerFavoritas)
  const [nome, setNome] = useState('')
  const [expressao, setExpressao] = useState('')
  const [erro, setErro] = useState('')

  const mudar = (nova: RolagemFavorita[]) => {
    setLista(nova)
    gravarFavoritas(nova)
  }
  const salvar = (e: React.FormEvent) => {
    e.preventDefault()
    const r = adicionarFavorita(lista, nome, expressao, novoId)
    setErro(r.erro)
    if (r.erro) return
    mudar(r.lista)
    setNome('')
    setExpressao('')
  }

  return (
    <section className="favoritas" aria-labelledby="titulo-favoritas">
      <h2 id="titulo-favoritas">Rolagens favoritas</h2>
      {lista.length === 0 ? (
        <p className="suave">Salve as rolagens que você repete, como "Ataque da espada: 1d20+5", e role com um toque.</p>
      ) : (
        <ul className="favoritas__lista">
          {lista.map((f) => (
            <li key={f.id}>
              <button type="button" className="botao favoritas__rolar" onClick={() => aoRolar(f.expressao, f.nome)}>
                <Icone nome="d20" />
                <span className="favoritas__nome">{f.nome}</span>
                <span className="suave numeros">{f.expressao}</span>
              </button>
              <button
                type="button"
                className="botao botao--fantasma botao--icone"
                onClick={() => mudar(removerFavorita(lista, f.id))}
                aria-label={`Apagar ${f.nome}`}
                title="Apagar"
              >
                <Icone nome="lixo" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form className="favoritas__novo" onSubmit={salvar}>
        <label className="campo">
          <span className="rotulo">Nome</span>
          <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ataque da espada" autoComplete="off" />
        </label>
        <label className="campo">
          <span className="rotulo">Rolagem</span>
          <input value={expressao} onChange={(e) => setExpressao(e.target.value)} placeholder="1d20+5" autoComplete="off" spellCheck={false} />
        </label>
        <button type="submit" className="botao">
          <Icone nome="mais" />
          Salvar
        </button>
      </form>
      <p className="campo__ajuda" role={erro ? 'alert' : undefined} aria-live="polite">
        {erro}
      </p>
    </section>
  )
}
