# Regras do projeto

App para quem organiza eventos: vender o ingresso, gerar o QR Code e conferir a entrada na porta.

- `App/`: modelo de telas do Venda ERP (.NET 8, MongoDB).
- `front/`: Angular.

## Limites

- Trabalhe só nesta pasta (`ingressos`).
- Não altere nada em `App/VendaERP.Core/` (inclui `Security/`) nem o arquivo `App/GlobalData.cs`.
- Em `App/Program.cs`, não altere as linhas de `DBSettings`, `ConexoesPorLicenca`, `DBAccess` e `LicencaMiddleware`.
- Não abra o `appsettings.Local.json`. Buscas também devem deixá-lo de fora.

## Execução

- O app já roda com `dotnet watch` na porta 5210. Não inicie outro.
- Não abra navegador: a página já fica aberta ao lado.
- Não instale pacotes nem baixe programas.

## Edição

- Mude os arquivos pela edição normal, sem script no terminal.

## Dados de exemplo

- Com `DADOS_DE_EXEMPLO=1`, em desenvolvimento, os dados ficam só na memória.
