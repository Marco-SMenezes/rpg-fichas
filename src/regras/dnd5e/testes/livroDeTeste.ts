/**
 * Livro de teste que faz o papel do `phb14` (Livro do Jogador além do SRD) nos testes.
 * Tem os mesmos ids, níveis, escolhas e contas do livro de verdade, mas os textos (`resumo`, material das
 * magias) são todos "Texto de teste, sem o conteúdo do livro." O conteúdo de verdade mora na nuvem (tabela `livros_dados`).
 */
import { registrarLivro, type DadosDoLivro } from '../registroDeLivros'
import dados from './phb14-teste.json' with { type: 'json' }

export const DADOS_PHB14_DE_TESTE = dados as unknown as DadosDoLivro

/** Põe o livro de teste junto das regras (como a nuvem faria). */
export const usarLivroDeTeste = () => registrarLivro('phb14', DADOS_PHB14_DE_TESTE)
