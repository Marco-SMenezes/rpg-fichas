import type { ReactNode } from 'react'
import { caminho, useRota, type Rota } from '../rotas'
import { Icone, type NomeIcone } from './Icone'
import { BotaoConta } from './Conta'
import { BotaoLivros } from './BotaoLivros'
import { SeletorTema } from './Tema'

interface Props {
  titulo?: string
  voltarPara?: string
  acoes?: ReactNode
}

export function Topo({ titulo, voltarPara, acoes }: Props) {
  return (
    <header className="topo">
      <div className="topo__dentro">
        {voltarPara ? (
          <a className="botao botao--fantasma botao--icone" href={voltarPara} aria-label="Voltar">
            <Icone nome="voltar" />
          </a>
        ) : (
          <a className="topo__marca" href={caminho.lista()} translate="no">
            <Icone nome="d20" tamanho={24} />
            Tomo
          </a>
        )}
        {voltarPara ? <span className="topo__titulo">{titulo}</span> : <Abas />}
        {acoes}
        {!voltarPara && <BotaoLivros />}
        <BotaoConta />
        <SeletorTema />
      </div>
    </header>
  )
}

const ABAS: { nome: string; curto?: string; icone: NomeIcone; href: string; ativa: (r: Rota) => boolean }[] = [
  { nome: 'Personagens', icone: 'pessoa', href: caminho.lista(), ativa: (r) => r.nome === 'lista' },
  { nome: 'Campanhas', icone: 'mapa', href: caminho.campanhas(), ativa: (r) => r.nome === 'campanhas' || r.nome === 'campanha' },
  { nome: 'Meus personagens', curto: 'NPCs', icone: 'grupo', href: caminho.meusPersonagens(), ativa: (r) => r.nome === 'meus-personagens' || r.nome === 'monstro' },
  { nome: 'Anotações', icone: 'arquivo', href: caminho.anotacoes(), ativa: (r) => r.nome === 'anotacoes' },
  { nome: 'Dados', icone: 'dados', href: caminho.dados(), ativa: (r) => r.nome === 'dados' },
  { nome: 'Guia', icone: 'livro', href: caminho.guia(), ativa: (r) => r.nome === 'guia' },
]

/** Abas principais do topo (nas páginas de primeiro nível). */
function Abas() {
  const rota = useRota()
  return (
    <nav className="abas" aria-label="Seções">
      {ABAS.map((a) => (
        <a
          key={a.nome}
          className="abas__aba"
          href={a.href}
          aria-label={a.nome}
          title={a.nome}
          aria-current={a.ativa(rota) ? 'page' : undefined}
        >
          <Icone nome={a.icone} />
          <span className="abas__nome">
            <span className="abas__longo">{a.nome}</span>
            {a.curto && <span className="abas__curto">{a.curto}</span>}
          </span>
        </a>
      ))}
    </nav>
  )
}
