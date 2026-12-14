import { listarCampanhas } from '../../../nuvem/campanhas'
import { nuvemConfigurada } from '../../../nuvem/config'
import { verificarConta } from '../../../nuvem/nuvem'
import { ConteudoConta } from '../../componentes/Conta'
import { Icone } from '../../componentes/Icone'
import { Topo } from '../../componentes/Topo'
import { useNuvem } from '../../estado'
import { caminho } from '../../rotas'
import { Anotacoes as AnotacoesPessoais } from '../campanhas/Anotacoes'
import { useCarga } from '../campanhas/usarCarga'

/** Aba Anotações da página principal: as anotações pessoais (sem campanha) e o caminho para as de cada campanha. */
export function PaginaDeAnotacoes() {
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
          <Conteudo />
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

function Conteudo() {
  const campanhas = useCarga(listarCampanhas, [])
  const lista = campanhas.dados ?? []
  return (
    <div className="anotacoes-pagina__corpo">
      <AnotacoesPessoais campanhas={lista} />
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
