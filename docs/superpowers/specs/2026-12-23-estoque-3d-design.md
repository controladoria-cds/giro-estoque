# Estoque 3D: desenho do projeto

## Intenção
- Ver o almoxarifado em 3D, parecido com o real, ligado à planilha importada.
- Achar onde está um item e ver onde está o valor parado. (Proposta; corrigir se o objetivo for outro.)

## Não é
- Planta em escala, simulação de volume ou controle de posição lateral.
- Editor de layout na tela.
- Fora do objetivo se: não achar o item, ou mostrar nível errado.

## Abordagens
| Opção | Troca |
|---|---|
| 3D leve em CSS | sem biblioteca; visual simples |
| **Three.js (escolhida pelo usuário)** | parecido com as fotos; app e painel bem mais pesados (aceito) |
| Planta 2D | mais simples; não é 3D |

## Layout físico (vista de cima; topo do desenho = fundo)
```
      [A][B][C][D]        [E]
 [Z]     [J ][I ]         [F]
      [  H   ][  G   ]
```
- Parede do fundo: A, B, C, D (esquerda → direita), frente para o sul.
- Parede direita: E (fundo), F (frente), viradas para o oeste.
- Meio: J (esquerda), I (direita), uma fileira.
- Parede da frente: H (esquerda), G (direita), viradas para o norte. O desenho original dizia "G, G"; as fotos mostram F, G, H em sequência. Os dados têm G e H.
- Parede esquerda: Z (sem foto; desenhar como estante comum).
- Corredores entre as fileiras.
- Layout fixo em um arquivo de dados (`src/warehouse/layout.js`).

## Endereço
- `<nível><estante>`, ex.: `0I`. Nível 0 = embaixo, cresce para cima.
- Sem posição lateral.
- I e J têm itens nos dois lados; o sistema não diz qual. O nível é um só: caixas visíveis dos dois lados, destaque no nível inteiro, e a lista avisa "lado não informado".
- Nível = `Cd Prateleira` (`shelfCode`, 0–5); estante = `Cd Reparticao` (`partitionCode`, letra). Conferido no BBOG4460 (583 linhas). `Cd Divisao` é ignorado.
- Q = contêiner fora do almoxarifado (desenhar como contêiner externo). R e S = itens pelos cantos, sem prateleira (desenhar como áreas no chão). Nos três vale a letra; o nível é ignorado.
- Letra `0` ou vazia: sem endereço.
- Conferido também no Analítico que o app importa (602 linhas).
- Todas as estantes mostram níveis 0–4; sobem até o maior nível que aparecer nos dados (ex.: 5I).
- Item sem endereço reconhecido ou de estante inexistente: contado em "N itens sem endereço no mapa", com lista.

## Tela
- Terceira aba **3D** em `#view-tabs`, só com planilha carregada.
- Visual das fotos: montantes azuis/cinza, longarinas laranja, bandeja metálica, caixas de papelão, plaqueta branca com o endereço na longarina.
- Caixas são ilustrativas: quantidade cresce com o nº de itens no nível (com teto). Nível sem item = vazio.
- Controles: girar, zoom, arrastar, botão "Voltar à vista inicial".
- Clique no nível: lista lateral (código, nome, saldo, valor, ação); clicar no item abre os detalhes já existentes.
- Busca por código ou nome: acende os níveis encontrados e aproxima a câmera.
- Botão "Cor por valor parado": pinta as caixas em escala de um só matiz, com legenda em R$. Valor parado = mesma regra do ranking por local (`analysis/indicators.js`), agrupada por endereço. Desligado por padrão.
- Item com saldo zero ou negativo não aparece no 3D: sem caixa, fora da lista, da busca e da cor (pedido do usuário).
- Cor por valor: soma o valor parado de todos os itens exibidos no endereço, sem excluir os locais 1 e 298 (decisão de quem escreveu).
- A sala tem vários códigos de Local (ex.: 3, 4, 7, 298, 625); o endereço é a letra, não o Local.
- Respeita o filtro de Local já existente; os demais filtros da tabela não afetam o 3D.
- Teclado/leitor de tela: seletor de endereço que abre a mesma lista.
- Sem WebGL: aviso e a tabela continua funcionando.
- `prefers-reduced-motion`: sem voo de câmera.
- Desktop primeiro; no celular gira/zoom por toque.

## Técnica
- `three` como devDependency; script gera um único ESM em `vendor/` (Three + OrbitControls) para funcionar sem build e offline; entra no `APP_SHELL`.
- Carregado só ao abrir a aba 3D (`import()`).
- Painel publicado leva o 3D junto (modelo regenerado).
- Desenhar só quando algo muda (sem laço contínuo); caixas instanciadas.
- Regra de endereço e agrupamento em módulo puro, com testes; a UI não reimplementa regra.
- READMEs e `README.md` da raiz atualizados.

## Fica a cargo de quem constrói
- Medidas relativas, materiais, luz, posição inicial da câmera, textos curtos.
