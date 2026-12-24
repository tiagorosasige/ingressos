# Ingressos e entrada no Venda ERP

Venda de ingressos com mapa de lugares, QR Code e conferência na porta, que roda dentro do Venda ERP. Feita em ASP.NET Razor, C#, Angular, SVG e MongoDB, a partir do modelo oficial de telas customizadas.

**Veja o projeto sendo feito, do código ao app no ar:** https://youtu.be/Ti3V5Lgb1Pc

![Eventos, como ingressos picotados](docs/1-eventos.png)

## O que ele faz

- **Eventos** (`/`): cada evento é um ingresso em SVG, com data, local e lugares vendidos.
- **Mapa e venda**: toque nos lugares, escolha o cliente e confirme. Cada lugar vira um ingresso com um código só dele.
- **QR Code**: desenhado em SVG por um gerador escrito no projeto, sem pacote e sem serviço de fora.
- **Entrada** (`/Entrada`): a câmera do celular lê o código, com o leitor do próprio navegador. Sem leitor, dá para digitar. O mapa acende conforme as pessoas entram.
- **Evento** (`/Evento`): o mapa é desenhado enquanto você digita as fileiras e os lugares.

![Mapa de lugares](docs/2-mapa.png)

![Ingressos com QR Code](docs/3-ingresso.png)

![Entrada, com a casa enchendo](docs/4-entrada.png)

Dois vendedores não conseguem vender o mesmo lugar, e o mesmo ingresso não entra duas vezes, mesmo lido ao mesmo tempo em dois celulares. Datas e horas seguem o horário de Brasília. Os clientes vêm do cadastro do ERP, só para leitura.

## Os pedidos feitos ao Claude

Estão todos em [PROMPTS.md](PROMPTS.md), com data, hora e o texto inteiro.

## Não altere a conexão com o banco

Deixe como estão:

- `App/VendaERP.Core/_Helpers/NAO_ALTERAR_DBSettings.cs`
- a pasta `App/VendaERP.Core/` (inclui `Security/`) e o arquivo `App/GlobalData.cs`, que o painel troca sozinho no envio
- as linhas do `App/Program.cs` que registram `DBSettings`, `ConexoesPorLicenca`, `DBAccess` e `LicencaMiddleware`

Dentro do ERP, o aplicativo recebe a conexão da licença de quem abriu, e cada cliente usa a própria base. Se você mudar esses trechos, o aplicativo não grava.

## Ver com dados de exemplo

Não precisa de banco de dados. Instale o SDK do .NET 8 ou mais novo e rode:

```powershell
$env:DADOS_DE_EXEMPLO = '1'
dotnet watch --project App
```

Se você só tem uma versão mais nova do .NET, rode antes `$env:DOTNET_ROLL_FORWARD = 'Major'`.

O Razor abre a página, e o Angular desenha a tela. Para mudar a tela, edite a pasta `front` e gere de novo (precisa do Node.js):

```powershell
cd front
npm install
npm run build
```

O resultado vai para `App/wwwroot/front`.

## Ligar na sua conta de teste

1. Copie `App/appsettings.Local.exemplo.json` para `App/appsettings.Local.json` e preencha com os dados da sua **conta de teste**, que você cria no Painel do Parceiro.
2. Rode sem a variável `DADOS_DE_EXEMPLO`.

O git já ignora o `appsettings.Local.json`. Ele fica só no seu computador: não envie para o GitHub e não inclua no .zip do projeto.

## Testes

Não precisam de banco de dados. Compile o aplicativo primeiro, porque os testes usam um arquivo gerado nessa etapa:

```powershell
dotnet build App
dotnet run --project Testes
```

## Onde está cada coisa

| Pasta ou arquivo | Conteúdo |
|---|---|
| `front/src/app` | Telas em Angular: eventos, mapa, ingresso, entrada e cadastro |
| `App/Views` | Páginas Razor que abrem o Angular |
| `App/Controllers` | Rotas dos eventos, da venda e da entrada |
| `App/Models` | Regras da bilheteria, gravação no banco e dados de exemplo |
| `App/VendaERP.Core` | Parte do modelo oficial, não altere |
| `Testes` | Testes das regras |

O primeiro commit é o modelo oficial e o segundo é a bilheteria. A diferença entre os dois mostra tudo o que foi programado.

## Colocar no ar

1. No Painel do Parceiro, abra **Marketplace, Projetos** e crie o projeto. O nome só aceita letras, sem acento.
2. Envie o código em um arquivo `.zip` que leve só a pasta `App`, dentro de uma pasta com o nome do projeto, sem `bin`, `obj` e `appsettings.Local.json`. As outras pastas do repositório ficam de fora: a análise reprova o envio com outro arquivo de projeto além do `App.csproj`.
3. Cadastre o aplicativo, com preço, descrição, imagens e lugar no menu.
4. Aguarde a homologação, que leva até 24 horas.
5. Inclua o aplicativo no plano e marque na licença do cliente.

Quer criar o seu? https://devs.vendaerp.com.br

Todos os dados das imagens são fictícios.
