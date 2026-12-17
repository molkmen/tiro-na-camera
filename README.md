# Tiro na Câmera

Jogo de tiro pela câmera do celular, 1 contra 1. Você aponta o celular para o seu amigo e atira. A IA reconhece o corpo dele e calcula o dano pela parte atingida.

## Como jogar
1. Os dois abrem o link do jogo no celular (precisa ser **HTTPS**, senão o navegador não libera a câmera).
2. Um toca em **Criar sala** e passa o código de 4 letras (ou o link pelo botão Compartilhar).
3. O outro digita o código e toca em **Entrar**.
4. Mire no amigo e toque em **ATIRAR**. Quem zerar a vida do outro ganha o round; o próximo começa em 5 segundos.

Também há o **Treinar sozinho**: aparece um boneco virtual no ambiente, preso no lugar pelo giroscópio. Ele anda, reage aos tiros, cai quando morre e atira de volta (dá para desligar no botão "Boneco atira"). Se tiver alguém na frente da câmera, também dá para mirar na pessoa.

## Dano
| Parte | Multiplicador |
|---|---|
| Cabeça | ×2,0 |
| Tronco | ×1,0 |
| Perna | ×0,7 |
| Braço | ×0,6 |

Quanto mais longe (menor a pessoa na tela), menor o dano, exceto no sniper.

| Arma | Dano base | Pente | Tipo |
|---|---|---|---|
| Revólver .38 | 34 | 6 | Semiautomática |
| Pistola 9mm | 20 | 15 | Semiautomática |
| Submetralhadora | 9 | 30 | Automática |
| Fuzil | 15 | 30 | Automática |
| Escopeta | 11 × 9 bagos | 6 | Curta distância |
| Sniper | 80 | 5 | Luneta 2,5× |

## Arquivos
- `index.html`: o jogo (câmera, detecção, tiro, rede, HUD, sons).
- `src/guns3d.js`: os modelos 3D das armas e das mãos (Three.js).
- `vendor/guns3d.bundle.js`: `src/guns3d.js` já empacotado com o Three.js. Se editar o `src`, gere de novo com:
  `npx esbuild src/guns3d.js --bundle --format=esm --minify --outfile=vendor/guns3d.bundle.js` (com `three` instalado via npm).
- `vendor/vision_bundle.mjs`, `vendor/wasm/` e `models/pose_landmarker_lite.task`: MediaPipe, a IA que reconhece o corpo.
- `vendor/peerjs.min.js`: conexão direta entre os celulares (WebRTC).

## Publicar
É um site estático: basta hospedar a pasta em qualquer lugar com HTTPS (GitHub Pages, Netlify, Cloudflare Pages).
A conexão entre os jogadores usa dois caminhos ao mesmo tempo:

1. **Direto** (WebRTC, pelo servidor público gratuito do PeerJS). É o mais rápido, mas muitas redes 4G bloqueiam.
2. **Pelo servidor**: as mensagens passam por servidores MQTT públicos (EMQX, HiveMQ e Mosquitto) via WebSocket. Funciona em qualquer rede.

Cada mensagem vai por todos os caminhos abertos, e quem recebe ignora as repetidas. O estado da rede aparece no menu ⚙ durante o jogo.

Para testar com servidores próprios: `?peerhost=SEU_HOST&peerport=9000` (PeerJS) e `?mqtt=wss://host1/mqtt,wss://host2/mqtt` (MQTT).

Na primeira vez o jogo baixa uns 22 MB (a maior parte é a IA). Depois fica no cache do navegador.

## Limitações
- O jogo sabe que tem **uma pessoa** na mira, mas não qual. Com mais gente por perto, quem estiver na mira conta como acerto.
- Quem decide se acertou é o celular de quem atirou.

Jogue em lugar aberto e seguro, longe de rua e escadas, e só com amigos que estão jogando.

## Realismo
- Armas 3D em primeira pessoa com mãos de luva, coice, clarão, fumaça e cápsulas ejetadas.
- O metal reflete a imagem da câmera e a luz da arma se ajusta ao ambiente.
- Tiros que não acertam ninguém deixam marca de bala na parede, com poeira, faíscas e lascas. As marcas ficam presas no lugar quando o celular gira (usa o giroscópio; no iPhone o navegador pede permissão).
