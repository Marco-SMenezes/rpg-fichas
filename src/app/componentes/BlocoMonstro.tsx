/** Bloco de estatísticas de um monstro, no formato do Livro dos Monstros. */
import type { ReactNode } from 'react'
import { ATRIBUTOS } from '../../regras/dnd5e/dados/atributos'
import { ACERTO_2024, comMenosComum } from '../../regras/dnd5e/dados/monstros/busca'
import type { Monstro, TextoDeMonstro } from '../../regras/dnd5e/dados/monstros/tipos'
import { Icone } from './Icone'

type Trecho = { texto: string } | { mostrar: string; expressao: string; rotulo: string }

const ROLAVEL = new RegExp(String.raw`${ACERTO_2024}|([+-]\d+) para acertar|\((\d+d\d+)(?: ?([+−-]) ?(\d+))?\)`, 'gi')

/** Separa o texto em pedaços comuns e pedaços que viram botão de rolar (acerto e dano). */
export function trechosRolaveis(texto: string, nome: string): Trecho[] {
  const r: Trecho[] = []
  let ultimo = 0
  for (const m of texto.matchAll(ROLAVEL)) {
    const i = m.index
    const [tudo, antes, acerto2024, acerto, dado, sinalDoDado, soma] = m
    if (acerto2024) {
      r.push({ texto: texto.slice(ultimo, i + antes!.length) })
      r.push({ mostrar: acerto2024, expressao: `1d20${comMenosComum(acerto2024)}`, rotulo: nome })
    } else if (acerto) {
      if (i > ultimo) r.push({ texto: texto.slice(ultimo, i) })
      r.push({ mostrar: acerto, expressao: `1d20${acerto}`, rotulo: nome })
      r.push({ texto: ' para acertar' })
    } else {
      if (i + 1 > ultimo) r.push({ texto: texto.slice(ultimo, i + 1) })
      r.push({
        mostrar: tudo.slice(1, -1),
        expressao: `${dado}${sinalDoDado ? `${comMenosComum(sinalDoDado)}${soma}` : ''}`,
        rotulo: `${nome} (dano)`,
      })
      r.push({ texto: ')' })
    }
    ultimo = i + m[0].length
  }
  if (ultimo < texto.length) r.push({ texto: texto.slice(ultimo) })
  return r
}

type Rolar = (expressao: string, rotulo: string) => void

/** **negrito** e _itálico_, com os trechos rolaveis dentro do texto comum. */
function Linha({ texto, nome, aoRolar }: { texto: string; nome: string; aoRolar: Rolar | undefined }) {
  const partes = texto.split(/(\*\*[^*]+\*\*|_[^_]+_)/g)
  return (
    <>
      {partes.map((p, i) => {
        if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>
        if (p.length > 2 && p.startsWith('_') && p.endsWith('_')) return <em key={i}>{p.slice(1, -1)}</em>
        if (!aoRolar) return p
        return trechosRolaveis(p, nome).map((t, j) =>
          'texto' in t ? (
            t.texto
          ) : (
            <button
              key={`${i}-${j}`}
              type="button"
              className="bloco-monstro__rolar numeros"
              data-rolar={t.expressao}
              onClick={() => aoRolar(t.expressao, t.rotulo)}
              title={`Rolar ${t.expressao}`}
            >
              {t.mostrar}
            </button>
          ),
        )
      })}
    </>
  )
}

/** Um traço ou ação. Com `dobrado`, só o nome aparece e a setinha abre o texto embaixo. */
function Texto({ t, aoRolar, dobrado }: { t: TextoDeMonstro; aoRolar: Rolar | undefined; dobrado?: boolean }) {
  const linhas = t.texto.split('\n').filter((l) => l.trim())
  const fechado = dobrado && !!t.nome
  const corpo = (
    <div className="bloco-monstro__texto">
      {linhas.map((l, i) => (
        <p key={i} className={l.startsWith('* ') ? 'bloco-monstro__item' : undefined}>
          {i === 0 && t.nome && !fechado && <strong className="bloco-monstro__nome-texto">{t.nome}. </strong>}
          <Linha texto={l.replace(/^\* /, '')} nome={t.nome} aoRolar={aoRolar} />
        </p>
      ))}
    </div>
  )
  if (!fechado) return corpo
  return (
    <details className="bloco-monstro__dobra">
      <summary>
        <Icone nome="avancar" tamanho={16} />
        {t.nome}
      </summary>
      {corpo}
    </details>
  )
}

const sinal = (n: number) => (n >= 0 ? `+${n}` : String(n))
const mod = (v: number) => Math.floor((v - 10) / 2)

function Linhas({ itens }: { itens: [string, ReactNode][] }) {
  const visiveis = itens.filter(([, v]) => v !== '' && v !== null && v !== undefined)
  if (!visiveis.length) return null
  return (
    <dl className="bloco-monstro__linhas">
      {visiveis.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Secao({
  titulo,
  itens,
  intro,
  aoRolar,
  dobrado,
}: {
  titulo: string
  itens: TextoDeMonstro[]
  intro?: string
  aoRolar: Rolar | undefined
  dobrado: boolean
}) {
  if (!itens.length) return null
  return (
    <section className="bloco-monstro__secao">
      <h4>{titulo}</h4>
      {intro && <p>{intro}</p>}
      {itens.map((t, i) => (
        <Texto key={i} t={t} aoRolar={aoRolar} dobrado={dobrado} />
      ))}
    </section>
  )
}

/** O site não guarda a arte dos livros: o link abre a busca de imagens pelo nome em inglês, que é o que acha a criatura. */
export const linkDeImagens = (nomeOriginal: string) => `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`D&D ${nomeOriginal}`)}`

export function BlocoMonstro({
  m,
  aoRolar,
  painel,
}: {
  m: Monstro
  aoRolar?: Rolar
  /** Ficha ao lado da lista do Elenco: nome e ação no alto, traços e ações fechados. */
  painel?: { papel: string; acao: ReactNode }
}) {
  const dobrado = !!painel
  const tipo =
    [m.tamanho, m.tipo.toLowerCase()].filter(Boolean).join(' ') +
    (m.subtipo ? ` (${m.subtipo})` : '') +
    (m.classe ? `, ${m.classe.toLowerCase()}` : '')
  const linhaDoTipo = m.linhaDoTipo ?? (m.tendencia ? `${tipo}, ${m.tendencia}` : tipo)
  const imagens = m.nomeOriginal && (
    <a className="bloco-monstro__imagens" href={linkDeImagens(m.nomeOriginal)} target="_blank" rel="noreferrer">
      Ver imagens
    </a>
  )
  const salvaguardas = ATRIBUTOS.filter((a) => m.salvaguardas[a.id] !== undefined)
    .map((a) => `${a.nome.slice(0, 3)} ${sinal(m.salvaguardas[a.id]!)}`)
    .join(', ')
  return (
    <article className="bloco-monstro">
      {painel && (
        <header className="bloco-monstro__topo">
          <div>
            <h2>{m.nome}</h2>
            <p className="suave">
              {`${painel.papel} · ${linhaDoTipo}`}
              {imagens}
            </p>
          </div>
          {painel.acao}
        </header>
      )}
      <div className="bloco-monstro__numeros">
        {!painel && (
          <header className="bloco-monstro__cabeca">
            <p className="suave">
              {linhaDoTipo}
              {imagens}
            </p>
          </header>
        )}
        <Linhas
          itens={[
            ['Classe de Armadura', `${m.ca}${m.caDescricao ? ` (${m.caDescricao})` : ''}`],
            ['Pontos de Vida', `${m.pv}${m.dadosDeVida ? ` (${m.dadosDeVida})` : ''}`],
            ['Deslocamento', m.deslocamento],
            [
              'Iniciativa',
              m.iniciativa === undefined ? (
                ''
              ) : aoRolar ? (
                <button
                  type="button"
                  className="bloco-monstro__rolar numeros"
                  data-rolar={`1d20${sinal(m.iniciativa)}`}
                  onClick={() => aoRolar(`1d20${sinal(m.iniciativa!)}`, 'Iniciativa')}
                  title={`Rolar 1d20${sinal(m.iniciativa)}`}
                >
                  {sinal(m.iniciativa)}
                </button>
              ) : (
                sinal(m.iniciativa)
              ),
            ],
          ]}
        />
        <table className="bloco-monstro__atributos numeros">
          <thead>
            <tr>
              {ATRIBUTOS.map((a) => (
                <th key={a.id} scope="col">
                  {a.abrev}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {ATRIBUTOS.map((a) => (
                <td key={a.id}>
                  {m.atributos[a.id]} ({sinal(mod(m.atributos[a.id]))})
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <Linhas
          itens={[
            ['Testes de resistência', salvaguardas],
            ['Perícias', m.pericias.map((p) => `${p.nome} ${sinal(p.bonus)}`).join(', ')],
            ['Vulnerabilidades', m.vulnerabilidades],
            ['Resistências', m.resistencias],
            ['Imunidades', m.imunidades],
            ['Imune a condições', m.imunidadesACondicao],
            ['Equipamento', m.equipamento ?? ''],
            ['Sentidos', m.sentidos],
            ['Idiomas', m.idiomas || '—'],
          ]}
        />
        <p className="bloco-monstro__nd">{`Nível de desafio ${m.nd} (${m.xp.toLocaleString('pt-BR')} XP${m.xpNoCovil ? `; ${m.xpNoCovil.toLocaleString('pt-BR')} no covil` : ''})`}</p>
      </div>
      <div className="bloco-monstro__textos">
        {m.tracos.length > 0 && (
          <section className="bloco-monstro__secao">
            {m.tracos.map((t, i) => (
              <Texto key={i} t={t} aoRolar={aoRolar} dobrado={dobrado} />
            ))}
          </section>
        )}
        <Secao titulo="Ações" itens={m.acoes} dobrado={dobrado} aoRolar={aoRolar} />
        <Secao titulo="Ações Bônus" itens={m.acoesBonus} dobrado={dobrado} aoRolar={aoRolar} />
        <Secao titulo="Reações" itens={m.reacoes} dobrado={dobrado} aoRolar={aoRolar} />
        <Secao titulo="Ações Lendárias" itens={m.lendarias} dobrado={dobrado} intro={m.descricaoLendaria} aoRolar={aoRolar} />
      </div>
    </article>
  )
}
