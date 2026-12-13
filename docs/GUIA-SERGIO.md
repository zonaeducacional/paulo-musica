# Publicar uma música ou atualizar a letra

O site e o aplicativo Android leem o mesmo catálogo. O [site de Paulo](https://zonaeducacional.github.io/paulo-musica/) usa o GitHub Pages. Os arquivos publicados podem ser baixados por qualquer visitante.

## Abrir no Debian

Na raiz, use Node 24.22.2, npm, Git, FFmpeg, ImageMagick com convert e identify e a fonte DejaVu Sans Bold. Com NVM carregado, execute nvm use. Em uma instalação nova, execute npm ci. Não rode builds de conteúdo simultaneamente, pois usam a mesma pasta temporária.

- npm run demo abre a demonstração em http://localhost:4174 com três instrumentais de teste de 40 segundos. A letra é ilustrativa.
- npm run dev abre o site com o conteúdo real. npm run build gera dist e npm run preview permite testar o site compilado.
- npm run estudio abre o formulário local. Escolha MP3, capa e letra. Informe artista e créditos confirmados. Para criar um LRC, cole o texto simples, toque o áudio e marque o início de cada verso. Marque publicado apenas quando estiver pronto. Extraia o ZIP dentro de conteudo/musicas. Não envie o ZIP inteiro ao Pages. O build recalcula o manifesto.

## Primeira gravação

Exemplo com nomes de arquivo ilustrativos. Execute na raiz e adapte o caminho da gravação.

```bash
mkdir -p conteudo/musicas/minha-musica
cp modelo.json conteudo/musicas/minha-musica/info.json
cp "$HOME/Música/gravacao.mp3" conteudo/musicas/minha-musica/audio.mp3
```

Edite info.json. Use o nome da pasta como id, em letras minúsculas sem acentos, números e hífens. Reserve o prefixo demo- para testes. Mantenha obraId estável para a composição e um id diferente por gravação. Informe titulo, artista, versao em três números e publicado como true. Consulte musica.schema.json. Os créditos são listas independentes. Deixe os desconhecidos vazios. Para um single use albumId nulo.

Arquivos adicionais aceitos incluem uma única capa.webp, capa.jpg, capa.png ou capa.gif (inclusive animada), overlay.png transparente, historia.md tratada como texto e letra.txt ou letra.lrc em UTF-8. Um verso sincronizado pode ser escrito como `[00:12.35]Texto do verso`. Para criar álbum use conteudo/albuns/meu-album/capa.webp ou capa.gif e info.json com `{"id":"meu-album","titulo":"Título","ano":2026,"apresentacao":"","publicado":true}`. Informe albumId e faixa nas músicas.

```bash
npm run validar
npm run registrar
npm run build
```

Inclua conteudo e historico no commit local revisado. Crie uma cópia privada dos originais e outro backup em mídia separada. Nunca envie material confidencial, rascunhos privados ou chaves para um repositório público. Mesmo com publicado falso o histórico público pode revelar o arquivo. A ficha usa SHA-256 dos bytes originais. O digest usa JSON compacto com chaves de objetos ordenadas por JavaScript, arrays na ordem declarada, UTF-8 e sem digest, histórico ou derivados. Uma recodificação ou mudança de espaços em info.json muda hashes. Isso permite conferir integridade. A autoria é declarada.

## Atualizar pelo site do GitHub

1. No repositório com os fontes, use Settings → Pages → GitHub Actions. O fluxo pages.yml valida pull requests e publica somente dist na main ou por disparo manual. A base relativa atende / e /paulo-musica/.
2. Use Add file → Upload files. Envie a pasta da nova música dentro de conteudo/musicas. Para uma atualização, prepare todos os arquivos alterados juntos. Por exemplo, substitua letra.txt ou letra.lrc e aumente versao de 1.0.0 para 1.0.1 no info.json no mesmo commit. Se houver LRC válido, ele tem prioridade sobre o TXT. Para preparar em etapas, defina publicado como false antes das mudanças, depois publique com versão nova. Prefira revisar em uma branch e integrar por squash.
3. O fluxo baixa o histórico completo do Git. scripts/history.mjs recupera os manifestos pelo primeiro pai dos commits publicados mesmo sem executar registrar. Não reutilize versões nem reescreva o histórico. Para corrigir uma revisão inválida que já entrou na main, preserve os originais e revise o histórico antes de publicar.
4. Confira o resultado em Actions, abra catalogo.json na URL do Pages e teste a faixa no navegador. O catálogo atualizado começa a aparecer após o deploy e a propagação dos caches. Para retirar uma obra, mude publicado para false. Cópias já baixadas não podem ser revogadas.

## Administração com PIN

Abra Artista → Administração. No primeiro acesso, crie e confirme um PIN de seis dígitos. A primeira pessoa a fazer isso define o PIN local. Faça a configuração antes de compartilhar o aparelho. Cada instalação tem seu próprio PIN e pode funcionar sem conexão. O PIN controla o acesso pela interface local. Ele não concede acesso ao GitHub nem centraliza a administração dos demais celulares.

Após entrar, escolha Importar biblioteca e selecione um backup JSON feito pela versão anterior do app. Confirme a substituição de favoritas, playlists e histórico. O áudio, a fila e os downloads permanecem no aparelho. O app não oferece mais a exportação dessa biblioteca. O ZIP de músicas do estúdio e os manifestos de integridade são arquivos diferentes.

Use Alterar PIN enquanto tiver acesso. Escolha Bloquear e sair ao terminar. A área fecha em dois minutos. Cinco erros de PIN bloqueiam tentativas por um minuto. Não há PIN universal nem recuperação remota. Apagar os dados locais também apaga biblioteca e downloads.

## Atualização nos celulares

No APK de demonstração, abra Artista → Administração → Configurar catálogo do GitHub Pages. Cole uma vez o endereço HTTPS do Pages terminado no nome do repositório, ou o endereço completo de catalogo.json. O aplicativo confere o catálogo antes de trocar a fonte. Para voltar à demonstração, envie o campo vazio. A biblioteca de testes fica separada. O primeiro APK público deve sair com o endereço já definido.

O aplicativo consulta o catálogo ao iniciar, voltar ao primeiro plano, recuperar internet e a cada cinco minutos em primeiro plano. Para consultar na hora, use a seta circular do Acervo ou Artista → Verificar atualizações do acervo. Música nova aparece na lista. Uma correção só da letra aproveita o áudio baixado. Ao trocar a gravação ou a arte, abra o menu da faixa e escolha Atualizar download. Espere a confirmação antes de ativar o modo avião. Uma faixa em reprodução continua com a fonte aberta até nova seleção. A fila em andamento não recebe lançamentos automaticamente.

Para testar offline, baixe explicitamente a música, aguarde a confirmação e feche e reabra sem rede. Teste o avanço no tempo. O painel Favoritas reúne as músicas marcadas, playlists, histórico e downloads. A limpeza de dados do navegador ou a desinstalação pode apagar os downloads.

## Gerar Android

Use JDK 21, SDK 36, Gradle Wrapper 8.14.3, Capacitor 8 e Media3 1.8.0. Aponte ANDROID_HOME para o SDK. Para teste local use npm run android:demo. Para usar o catálogo público use a URL configurada abaixo.

```bash
export ANDROID_HOME="$HOME/Android/Sdk"
export VITE_CATALOGO=https://zonaeducacional.github.io/paulo-musica/catalogo.json
npm run android
cd android
./gradlew :app:assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

O build público deixa os MP3 fora do APK. Se separar a mídia, configure VITE_MIDIA como URL HTTPS de diretório terminada em barra, preservando media/ e capas de álbuns. Confira a resposta do catálogo com o cabeçalho Origin https://localhost, o acesso CORS e respostas 206 para Range nos MP3. A instalação de teste via adb exige depuração habilitada e aparelho autorizado. O workflow android.yml também gera um APK de demonstração manualmente.

Para mudar código ou interface, aumente versionCode e versionName em android/app/build.gradle. Confirme o identificador br.app.vibelab.paulooliveira antes da primeira publicação. O responsável deve assinar o APK de distribuição no Android Studio, mantendo chave e backup fora do Git. Para atualizar por cima, mantenha o mesmo identificador e a mesma chave de assinatura. Distribua o APK assinado para instalação pelo usuário. Certificados de debug de máquinas ou execuções diferentes podem divergir. Não use o APK de teste para distribuição definitiva.

Referências técnicas consultadas incluem [MediaSessionService](https://developer.android.com/media/media3/session/background-playback), [Capacitor](https://capacitorjs.com/docs/android/custom-code), [assinatura](https://developer.android.com/studio/publish/app-signing), [versões Android](https://developer.android.com/studio/publish/versioning) e [build do Vite](https://vite.dev/guide/build.html).
