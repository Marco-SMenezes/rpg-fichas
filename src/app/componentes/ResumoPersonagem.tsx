import type { ReactNode } from 'react'
import { vidaDaFichaLivre } from '../../combate/regras'
import { ATRIBUTOS } from '../../regras/dnd5e/dados/atributos'
import { calcularFicha } from '../../regras/dnd5e/motor/ficha'
import type { Personagem } from '../../regras/dnd5e/tipos'
import { sinal } from '../../rolagem/rolagem'
import type { FichaLivre, Modelo } from '../../universal/modelo'
import { caminho } from '../rotas'
import { formatarNumero, resumoPersonagem } from '../util'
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
  aoExportar,
  aoExcluir,
}: {
  p: Personagem
  aoDuplicar: () => void
  aoExportar: () => void
  aoExcluir: () => void
}) {
  const ficha = calcularFicha(p)
  const maior = Math.max(...ATRIBUTOS.map((a) => ficha.atributos[a.id].valor))
  return (
    <article className="resumo resumo--dnd" aria-labelledby="resumo-nome">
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

      <footer className="resumo__acoes">
        <a className="botao botao--primario" href={caminho.ficha(p.id)}>
          Abrir ficha
        </a>
        <button type="button" className="botao" onClick={aoDuplicar}>
          <Icone nome="copiar" />
          Duplicar
        </button>
        <button type="button" className="botao" onClick={aoExportar}>
          <Icone nome="baixar" />
          Exportar
        </button>
        <button type="button" className="botao botao--icone resumo__excluir" onClick={aoExcluir} aria-label={`Excluir ${p.nome}`} title="Excluir">
          <Icone nome="lixo" />
        </button>
      </footer>
    </article>
  )
}

/** Resumo de uma ficha personalizada (outro sistema): o painel neutro, com a vida se o modelo tiver. */
export function ResumoFichaLivre({ f, modelo }: { f: FichaLivre; modelo: Modelo | undefined }) {
  const vida = modelo ? vidaDaFichaLivre(modelo, f) : null
  return (
    <article className="resumo resumo--livre" aria-labelledby="resumo-nome">
      <header className="resumo__cabeca">
        <Retrato nome={f.nome} tamanho={72} />
        <div className="resumo__titulo">
          <h2 id="resumo-nome" className="resumo__nome">
            {f.nome}
          </h2>
          <p className="resumo__sub">Ficha personalizada · {modelo?.nome ?? 'Modelo excluído'}</p>
        </div>
      </header>
      {vida && (
        <div className="resumo__vitais">
          <Placa rotulo="Vida" larga>
            <span className="resumo__valor numeros">
              {vida.pv}
              <small> / {vida.max}</small>
            </span>
            <Segmentos atual={vida.pv} maximo={vida.max} />
          </Placa>
        </div>
      )}
      <footer className="resumo__acoes">
        <a className="botao botao--primario" href={caminho.livre(f.id)}>
          Abrir ficha
        </a>
      </footer>
    </article>
  )
}
