import { useEffect, useState } from 'react'
import { formaDoMonstro } from '../../../../bestiario/formaSelvagem'
import { ndComoNumero } from '../../../../regras/dnd5e/dados/monstros/busca'
import type { Monstro } from '../../../../regras/dnd5e/dados/monstros/tipos'
import { carregarSRD } from '../../../../regras/dnd5e/dados/monstros/srd'
import { novoId } from '../../../../regras/dnd5e/motor/criacao'
import {
  bestiarioDaMagia,
  criaturasDaMagia,
  espiritoDaMagia,
  limiteDeVarios,
  montarEspirito,
  opcoesDoBestiario,
} from '../../../../regras/dnd5e/motor/invocacaoDeMagia'
import { chamarInvocacao } from '../../../../regras/dnd5e/motor/invocacoes'
import type { Magia, ModeloDeEspirito, RegraDoBestiario } from '../../../../regras/dnd5e/tipos'
import type { PropsBloco } from '../contexto'

/** Depois de conjurar, chama a criatura da magia: o espírito pelo círculo do espaço ou criaturas do bestiário por ND. */
export function ChamarCriatura({
  magia,
  espaco,
  conjurada,
  p,
  f,
  atualizar,
}: Pick<PropsBloco, 'p' | 'f' | 'atualizar'> & { magia: Magia; espaco: number; conjurada: boolean }) {
  const modelo = espiritoDaMagia(magia)
  const regra = bestiarioDaMagia(magia)
  if (!f.conjuracao) return null
  if (modelo)
    return (
      <Espirito
        key={magia.id}
        modelo={modelo}
        magia={magia}
        espaco={espaco}
        conjurada={conjurada}
        p={p}
        atualizar={atualizar}
        ataque={f.conjuracao.ataque}
        cd={f.conjuracao.cd}
        mod={f.conjuracao.ataque - f.proficiencia}
      />
    )
  if (regra) return <DoBestiario key={magia.id} magia={magia} regra={regra} espaco={espaco} conjurada={conjurada} p={p} atualizar={atualizar} />
  return null
}

function Espirito({
  magia,
  modelo,
  espaco,
  conjurada,
  p,
  atualizar,
  ataque,
  cd,
  mod,
}: Pick<PropsBloco, 'p' | 'atualizar'> & {
  magia: Magia
  modelo: ModeloDeEspirito
  espaco: number
  conjurada: boolean
  ataque: number
  cd: number
  mod: number
}) {
  const [opcao, setOpcao] = useState(modelo.opcoes[0]!)
  const [chamado, setChamado] = useState(false)
  const [gasto, setGasto] = useState(0)
  const varios = limiteDeVarios(modelo, espaco, mod)
  const ficha = montarEspirito(modelo, opcao, espaco, { ataque, cd, mod })
  const custo = varios?.custo[opcao] ?? 0
  const cabe = !varios || gasto + custo <= varios.limite
  const travado = varios ? false : chamado
  return (
    <div className="campo">
      <span className="rotulo">{modelo.nome}</span>
      <div className="segmentos" role="group" aria-label={modelo.rotulo}>
        {modelo.opcoes.map((o) => (
          <button key={o} type="button" aria-pressed={opcao === o} disabled={travado} onClick={() => setOpcao(o)}>
            {o}
          </button>
        ))}
      </div>
      <p className="numeros">
        CA {ficha.ca} · {ficha.pvMaximo} PV · {ficha.deslocamento}
      </p>
      <p className="numeros">{ficha.ataques.map((a) => `${a.nome} ${a.dano} ${a.tipo}`).join(' · ')}</p>
      {varios && (
        <p className="numeros" aria-live="polite">
          Objetos: {gasto} de {varios.limite} · {opcao} gasta {custo}
        </p>
      )}
      <button
        type="button"
        className="botao botao--primario"
        disabled={!conjurada || travado || !cabe}
        onClick={() => {
          atualizar(chamarInvocacao(p, ficha, novoId(), magia))
          setChamado(true)
          setGasto((g) => g + custo)
        }}
      >
        {varios ? (chamado ? 'Chamar outro (veja na aba Combate)' : 'Chamar') : chamado ? 'Chamado (veja na aba Combate)' : 'Chamar o espírito'}
      </button>
    </div>
  )
}

function DoBestiario({
  magia,
  regra,
  espaco,
  conjurada,
  p,
  atualizar,
}: Pick<PropsBloco, 'p' | 'atualizar'> & { magia: Magia; regra: RegraDoBestiario; espaco: number; conjurada: boolean }) {
  const linhas = opcoesDoBestiario(regra, espaco)
  const [indice, setIndice] = useState(0)
  const [todos, setTodos] = useState<Monstro[] | null>(null)
  const [livre, setLivre] = useState(false)
  const [chamados, setChamados] = useState(0)
  useEffect(() => {
    let vivo = true
    void carregarSRD().then((m) => vivo && setTodos(m))
    return () => {
      vivo = false
    }
  }, [])
  const linha = linhas[Math.min(indice, linhas.length - 1)]!
  const lista = !todos
    ? []
    : livre
      ? [...todos].sort((a, b) => ndComoNumero(a.nd) - ndComoNumero(b.nd) || a.nome.localeCompare(b.nome, 'pt-BR'))
      : criaturasDaMagia(regra, linha.nd, todos)
  const fim = chamados >= linha.qtd
  return (
    <div className="campo">
      <span className="rotulo">Criaturas chamadas</span>
      {linhas.length > 1 && (
        <div className="segmentos" role="group" aria-label="Quantidade e ND">
          {linhas.map((l, i) => (
            <button key={l.nd} type="button" aria-pressed={i === indice} disabled={chamados > 0} onClick={() => setIndice(i)}>
              {l.qtd} × ND {l.nd}
            </button>
          ))}
        </div>
      )}
      <p className="numeros" aria-live="polite">
        {linhas.length > 1 ? `${linha.qtd} criaturas de ND ${linha.nd} ou menos` : `1 criatura de ND ${linha.nd} ou menos`} · chamadas {chamados} de{' '}
        {linha.qtd}
      </p>
      <label className="opcao">
        <input type="checkbox" checked={livre} onChange={(e) => setLivre(e.target.checked)} />
        <span className="opcao__texto">
          <span className="opcao__titulo">Mostrar qualquer criatura do SRD</span>
        </span>
      </label>
      {!todos ? (
        <p className="suave">Carregando as criaturas…</p>
      ) : (
        <ul className="ataques">
          {lista.slice(0, 40).map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="ataque"
                disabled={!conjurada || fim}
                onClick={() => {
                  atualizar(chamarInvocacao(p, formaDoMonstro(m), novoId(), magia))
                  setChamados((c) => c + 1)
                }}
              >
                <span className="ataque__nome">{m.nome}</span>
                <span className="ataque__bonus numeros">ND {m.nd}</span>
                <span className="ataque__detalhe">
                  CA {m.ca} · {m.pv} PV
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
