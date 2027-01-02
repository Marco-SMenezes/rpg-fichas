/** Uma imagem pronta para desenhar, na tela do editor ou no desenhista (que não tem `Image`). */
export type Imagem = (HTMLImageElement | ImageBitmap) & { naturalWidth?: number }

export const larguraDaImagem = (i: Imagem) => i.naturalWidth ?? i.width

export async function carregarImagem(src: string): Promise<Imagem> {
  if (typeof Image !== 'undefined') {
    const img = new Image()
    img.src = src
    await img.decode()
    return img
  }
  const resposta = await fetch(src)
  if (!resposta.ok) throw new Error(`Não veio a imagem ${src}`)
  return createImageBitmap(await resposta.blob())
}
