# Pedidos feitos ao Claude

Cada pedido digitado no VS Code para criar este projeto, na ordem, com a data e a hora do envio e o texto inteiro.

## Pedido 1, 19/12/2026 às 11:27:40

Leia a pasta ingressos. Ela tem o modelo de telas do Venda ERP e, em front, um Angular novo. Vamos fazer um app para quem organiza eventos: vender o ingresso, gerar o QR Code e conferir a entrada na porta. Me explique em poucas linhas como você faria. Ainda não programe.

## Pedido 2, 19/12/2026 às 11:29:02

Crie um CLAUDE.md com as regras. Trabalhe só nesta pasta. Não altere a pasta VendaERP.Core, nem as linhas DBSettings e DBAccess do Program.cs. Não abra o appsettings.json. O app já roda com dotnet watch na porta 5210, então não inicie outro. Não abra navegador, a página já fica aberta aqui ao lado. Mude os arquivos pela edição normal, sem script no terminal. Não instale pacotes nem baixe programas. Com DADOS_DE_EXEMPLO=1, em desenvolvimento, os dados ficam só na memória.

## Pedido 3, 19/12/2026 às 11:29:56

Agora ligue o Angular ao Razor. O Razor abre a página, e o Angular cuida da tela. O build do Angular vai para App/wwwroot/front, com nomes fixos. Comece só com o título, Ingressos, abrindo direto no início. Troque a barra cinza do modelo por um topo leve, e tire os exemplos do menu.

## Pedido 4, 19/12/2026 às 11:33:00

Quero uma identidade própria, de bilheteria de teatro. Fundo claro cor de papel, ingressos com a borda picotada e o canhoto destacável, vinho nos botões e detalhes em mostarda. Sem degradê. Use a fonte Inter, que já está em front/public/fontes. Na tela inicial, cada evento é um ingresso desenhado em SVG, com nome, data, local e quantos lugares já foram vendidos. Crie seis eventos de exemplo bem diferentes, e aproveite a largura da tela no computador.

## Pedido 5, 19/12/2026 às 11:35:08

Ao tocar em um evento, abre o mapa de lugares em SVG: o palco na frente, as fileiras em curva, com letra e número. Lugar livre, vendido e escolhido precisam ser diferentes na cor e também na forma. Passar o mouse ou o teclado mostra o lugar e o preço.

## Pedido 6, 19/12/2026 às 11:39:00

Crie a venda. A pessoa toca em um ou mais lugares, escolhe o comprador, vê o total e confirma. Cada lugar vira um ingresso com um código único, difícil de adivinhar. Na confirmação, o canhoto se destaca do ingresso, com uma animação curta.

## Pedido 7, 19/12/2026 às 11:41:15

No ingresso, desenhe o QR Code em SVG, com o código dele. Escreva o gerador de QR Code aqui no projeto, sem pacote e sem serviço da internet, seguindo a norma. Deixe uma margem branca em volta, e o ingresso pronto para imprimir ou mostrar no celular.

## Pedido 8, 19/12/2026 às 11:43:51

Agora a porta do evento, em /Entrada, feita para o celular. A câmera lê o QR Code usando o leitor do próprio navegador, o BarcodeDetector. Se o aparelho não tiver esse leitor, ou não liberar a câmera, aparece o campo para digitar o código. A resposta ocupa a tela: pode entrar, já entrou, com a hora, ou ingresso não encontrado. Use cor, símbolo e texto.

## Pedido 9, 19/12/2026 às 11:46:09

Na mesma tela, mostre a casa enchendo: o mapa do evento em miniatura, onde cada lugar acende quando a pessoa entra, com o número de quem já entrou e quem falta.

## Pedido 10, 19/12/2026 às 11:49:40

Falta criar o evento, em /Evento. Nome, data, hora, local, quantas fileiras, lugares por fileira e o preço. O mapa de lugares é desenhado enquanto a pessoa digita. Permita editar, mas nunca tirar um lugar que já foi vendido.

## Pedido 11, 19/12/2026 às 11:52:32

Grave tudo no banco do ERP, em coleções próprias, usando o DBAccess. O comprador vem do cadastro de clientes do ERP, só para leitura. Dois vendedores nunca conseguem vender o mesmo lugar, e o mesmo ingresso nunca entra duas vezes, mesmo lido ao mesmo tempo em dois celulares. Use sempre o horário de Brasília.

## Pedido 12, 19/12/2026 às 11:56:36

Por último, crie um projeto Testes, sem banco de dados. Teste dois vendedores no mesmo lugar, o mesmo ingresso lido duas vezes, o código que não existe, o total da venda, e compare o QR Code gerado com um exemplo conhecido da norma. Compile tudo e me diga o resultado.
