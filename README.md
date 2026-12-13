# Paulo Oliveira • Compositor

[Ouvir no navegador](https://zonaeducacional.github.io/paulo-musica/) · [Catálogo](https://zonaeducacional.github.io/paulo-musica/catalogo.json) · [Guia de administração](docs/GUIA-SERGIO.md)

Aplicativo musical com letras, playlists locais, downloads e busca no acervo. O site apresenta o perfil do compositor enquanto não houver gravações publicadas.

## Desenvolvimento

Use a versão de Node indicada em `.nvmrc`, Git, FFmpeg e ImageMagick. Instale as dependências com `npm ci`.

- `npm run demo` abre a demonstração com três gravações sintéticas, separadas do acervo público.
- `npm run estudio` abre o formulário local para preparar uma gravação.
- `npm run validar`, `npm run lint` e `npm run testar` verificam o catálogo e o código.
- `npm run build` cria o site em `dist`. O GitHub Actions publica essa pasta no Pages quando a branch main é atualizada.

## Conteúdo

Cada gravação ocupa uma pasta em `conteudo/musicas`. O modelo fica em `modelo.json`. Confira os créditos e as autorizações antes de publicar. Este repositório é público, inclusive no histórico. Mantenha arquivos privados e rascunhos fora dele.
