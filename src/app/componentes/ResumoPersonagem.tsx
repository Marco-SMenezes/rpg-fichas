import type { ReactNode } from 'react'
import { ATRIBUTOS } from '../../regras/dnd5e/dados/atributos'
import { calcularFicha } from '../../regras/dnd5e/motor/ficha'
import type { Personagem } from '../../regras/dnd5e/tipos'
import { sinal } from '../../rolagem/rolagem'
import type { FichaLivre, Modelo } from '../../universal/modelo'
import { camposDoResumo } from '../../universal/resumo'
import { caminho } from '../rotas'
import { fichaDisponivel, formatarNumero, resumoPersonagem } from '../util'
import { Retrato } from './CampoRetrato'
import { Icone } from './Icone'

const SEGMENTOS = 20

/** Vida em 20 segmentos, como uma barra de jogo. Abaixo de 30% fica na cor de perigo. */
function Segmentos({ atual, maximo }: { atual: number; maximo: number }) {
  const fracao = maximo > 0 ? Math.max(0, Math.min(1, atual / maximo)) : 0
  const cheios = Math.round(fracao * SEGMENTOS)
  return (
    <span className={`resumo__segmentos${fracao < 0.3 ? ' resumo__segmentos--baixo' : ''}`} aria-hidden="true">
      {Array.from({ length: SEGMENTOS }, (_, i) => (
        <i key={i} className={i < cheios ? 'cheio' : undefined} />
      ))}
    </span>
  )
}

/** Barra lisa (fichas personalizadas): a mesma informação dos segmentos, num desenho próprio. */
function Barra({ atual, maximo }: { atual: number; maximo: number }) {
  const fracao = maximo > 0 ? Math.max(0, Math.min(1, atual / maximo)) : 0
  return (
    <span className={`resumo__barra${fracao < 0.3 ? ' resumo__barra--baixa' : ''}`} aria-hidden="true">
      <span style={{ inlineSize: `${fracao * 100}%` }} />
    </span>
  )
}

function Placa({ rotulo, curto, children, larga = false }: { rotulo: string; curto?: string; children: ReactNode; larga?: boolean }) {
  return (
    <div className={`resumo__placa${larga ? ' resumo__placa--larga' : ''}`}>
      <span className="resumo__rotulo">
        {curto ? (
          <>
            <span className="resumo__rotulo-longo">{rotulo}</span>
            <abbr className="resumo__rotulo-curto" title={rotulo}>
              {curto}
            </abbr>
          </>
        ) : (
          rotulo
        )}
      </span>
      {children}
    </div>
  )
}

/**
 * Resumo de um personagem de D&D na pele do sistema: um objeto escuro com a vida, a defesa e os atributos,
 * e as ações da ficha (abrir, duplicar, exportar, excluir).
 */
export function ResumoPersonagem({
  p,
  aoDuplicar,
  aoConverter,
  aoExportar,
  aoExcluir,
}: {
  p: Personagem
  aoDuplicar: () => void
  /** Presente só em ficha de 2014 quando o livro de 2024 está carregado. */
  aoConverter?: () => void
  aoExportar: () => void
  aoExcluir: () => void
}) {
  // Livro que ainda não carregou: mostra só o que não depende dele, com as ações que não mexem na ficha.
  if (!fichaDisponivel(p)) {
    return (
      <article className="resumo resumo--objeto resumo--dnd" aria-labelledby="resumo-nome">
        <header className="resumo__cabeca">
          <Retrato src={p.retrato} nome={p.nome} tamanho={72} />
          <div className="resumo__titulo">
            <h2 id="resumo-nome" className="resumo__nome">
              {p.nome}
            </h2>
            <p className="resumo__sub">{resumoPersonagem(p)}</p>
          </div>
        </header>
        <p className="suave">Esta ficha usa um livro que ainda não terminou de baixar. Nada foi alterado.</p>
        <Acoes href={caminho.ficha(p.id)} nome={p.nome} aoDuplicar={aoDuplicar} aoExportar={aoExportar} aoExcluir={aoExcluir} />
      </article>
    )
  }
  const ficha = calcularFicha(p)
  const maior = Math.max(...ATRIBUTOS.map((a) => ficha.atributos[a.id].valor))
  return (
    <article className="resumo resumo--objeto resumo--dnd" aria-labelledby="resumo-nome">
      <header className="resumo__cabeca">
        <Retrato src={p.retrato} nome={p.nome} tamanho={72} />
        <div className="resumo__titulo">
          <h2 id="resumo-nome" className="resumo__nome">
            {p.nome}
          </h2>
          <p className="resumo__sub">{resumoPersonagem(p)}</p>
        </div>
      </header>

      <div className="resumo__vitais">
        <Placa rotulo="Pontos de vida" larga>
          <span className="resumo__valor numeros">
            {p.estado.pvAtual}
            <small> / {ficha.pvMaximo}</small>
            {p.estado.pvTemporario > 0 && <small> +{p.estado.pvTemporario}</small>}
          </span>
          <Segmentos atual={p.estado.pvAtual} maximo={ficha.pvMaximo} />
        </Placa>
        <Placa rotulo="CA">
          <span className="resumo__valor numeros">{ficha.ca.valor}</span>
        </Placa>
        <Placa rotulo="Iniciativa" curto="Inic.">
          <span className="resumo__valor numeros">{sinal(ficha.iniciativa)}</span>
        </Placa>
        <Placa rotulo="Deslocamento" curto="Desloc.">
          <span className="resumo__valor numeros">
            {formatarNumero(ficha.deslocamento)}
            <small> m</small>
          </span>
        </Placa>
      </div>

      <ul className="resumo__atributos" aria-label="Atributos">
        {ATRIBUTOS.map((a) => {
          const v = ficha.atributos[a.id]
          return (
            <li key={a.id} className={`resumo__atributo${v.valor === maior ? ' resumo__atributo--forte' : ''}`}>
              <abbr className="resumo__sigla" title={a.nome}>
                {a.abrev}
              </abbr>
              <span className="resumo__atributo-valor numeros">{v.valor}</span>
              <span className="resumo__mod numeros">{sinal(v.modificador)}</span>
            </li>
          )
        })}
      </ul>

      <Acoes
        href={caminho.ficha(p.id)}
        nome={p.nome}
        aoDuplicar={aoDuplicar}
        aoConverter={aoConverter}
        aoExportar={aoExportar}
        aoExcluir={aoExcluir}
      />
    </article>
  )
}

/** Abrir a ficha, duplicar, exportar e excluir: as mesmas ações em qualquer sistema. */
function Acoes({
  href,
  nome,
  aoDuplicar,
  aoConverter,
  aoExportar,
  aoExcluir,
}: {
  href: string
  nome: string
  aoDuplicar: () => void
  aoConverter?: () => void
  aoExportar: (() => void) | null
  aoExcluir: () => void
}) {
  return (
    <footer className="resumo__acoes">
      <a className="botao botao--primario" href={href}>
        Abrir ficha
      </a>
      <button type="button" className="botao" onClick={aoDuplicar}>
        <Icone nome="copiar" />
        Duplicar
      </button>
      {aoConverter && (
        <button type="button" className="botao" onClick={aoConverter}>
          <Icone nome="copiar" />
          Duplicar como 2024
        </button>
      )}
      <button
        type="button"
        className="botao"
        onClick={aoExportar ?? undefined}
        disabled={!aoExportar}
        title={aoExportar ? undefined : 'O modelo desta ficha foi excluído'}
      >
        <Icone nome="baixar" />
        Exportar
      </button>
      <button type="button" className="botao botao--icone resumo__excluir" onClick={aoExcluir} aria-label={`Excluir ${nome}`} title="Excluir">
        <Icone nome="lixo" />
      </button>
    </footer>
  )
}

/**
 * Resumo de uma ficha personalizada (outro sistema), no painel neutro: o primeiro texto curto, os recursos com
 * barra e os números e fórmulas da primeira seção do modelo.
 */
export function ResumoFichaLivre({
  f,
  modelo,
  aoDuplicar,
  aoExportar,
  aoExcluir,
}: {
  f: FichaLivre
  modelo: Modelo | undefined
  aoDuplicar: () => void
  aoExportar: (() => void) | null
  aoExcluir: () => void
}) {
  const r = modelo ? camposDoResumo(modelo, f) : null
  return (
    <article className="resumo resumo--livre" aria-labelledby="resumo-nome">
      <header className="resumo__cabeca">
        <Retrato nome={f.nome} tamanho={72} />
        <div className="resumo__titulo">
          <h2 id="resumo-nome" className="resumo__nome">
            {f.nome}
          </h2>
          <p className="resumo__sub">
            Ficha personalizada · {modelo?.nome ?? 'Modelo excluído'}
            {r?.subtitulo && <> · {r.subtitulo}</>}
          </p>
        </div>
      </header>
      {r && r.recursos.length > 0 && (
        <div className="resumo__recursos">
          {r.recursos.map((x, i) => (
            <Placa key={x.rotulo + i} rotulo={x.rotulo}>
              <span className="resumo__valor numeros">
                {x.atual}
                <small> / {x.maximo}</small>
              </span>
              <Barra atual={x.atual} maximo={x.maximo} />
            </Placa>
          ))}
        </div>
      )}
      {r && r.valores.length > 0 && (
        <div className="resumo__campos">
          {r.valores.map((x, i) => (
            <Placa key={x.rotulo + i} rotulo={x.rotulo}>
              <span className="resumo__valor numeros">{x.valor}</span>
            </Placa>
          ))}
        </div>
      )}
      <Acoes href={caminho.livre(f.id)} nome={f.nome} aoDuplicar={aoDuplicar} aoExportar={aoExportar} aoExcluir={aoExcluir} />
    </article>
  )
}
