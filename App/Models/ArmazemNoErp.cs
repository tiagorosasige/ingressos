using System.Collections.Concurrent;
using MongoDB.Bson;
using MongoDB.Driver;
using VendaERP.Core;
using VendaERP.Core.Models;

namespace App.Models
{
    /// <summary>O banco do ERP, pelo DBAccess.</summary>
    public class ArmazemNoErp : IArmazem
    {
        private static readonly FilterDefinitionBuilder<IngressoEvento> Onde = Builders<IngressoEvento>.Filter;
        private static readonly UpdateDefinitionBuilder<IngressoEvento> Grava = Builders<IngressoEvento>.Update;

        private const int MaximoDeEventosNaLista = 200;
        private const int MaximoDeClientesNaBusca = 20;

        // Bancos que já receberam o índice: este armazém nasce a cada requisição.
        private static readonly ConcurrentDictionary<string, bool> ComIndice = new();

        private readonly IMongoCollection<IngressoEvento> _eventos;
        private readonly IMongoCollection<DtoPessoa> _pessoas;

        public ArmazemNoErp(DBAccess db)
        {
            _eventos = db.CreateRepository<IngressoEvento>().Collection;
            _pessoas = db._repositoryPessoa.Collection;
            // A porta procura pelo código. Criar um índice que já existe não faz nada.
            var banco = _eventos.CollectionNamespace.FullName;
            if (!ComIndice.ContainsKey(banco))
            {
                _eventos.Indexes.CreateOne(new CreateIndexModel<IngressoEvento>(
                    Builders<IngressoEvento>.IndexKeys.Ascending("Ingressos.Codigo")));
                ComIndice[banco] = true;
            }
        }

        // A lista mostra os eventos mais recentes, sem os ingressos de cada um: eles só vêm quando o evento é aberto.
        public IReadOnlyList<IngressoEvento> Eventos() =>
            _eventos.Find(Onde.Empty)
                .SortByDescending(e => e.Inicio)
                .Limit(MaximoDeEventosNaLista)
                .Project<IngressoEvento>(Builders<IngressoEvento>.Projection.Exclude(e => e.Ingressos))
                .ToList();

        public IngressoEvento? Buscar(string id) =>
            ObjectId.TryParse(id, out _) ? _eventos.Find(e => e.Id == id).FirstOrDefault() : null;

        public IngressoEvento? BuscarPorCodigo(string codigo) =>
            _eventos.Find(Onde.Eq("Ingressos.Codigo", codigo)).FirstOrDefault();

        public void Criar(IngressoEvento evento)
        {
            evento.Id = ObjectId.GenerateNewId().ToString();
            _eventos.InsertOne(evento);
        }

        // A condição e a gravação são uma operação só no servidor: dois vendedores não passam os dois.
        public bool Vender(string id, int versao, IReadOnlyList<string> lugares, IReadOnlyList<BilheteVendido> ingressos) =>
            _eventos.UpdateOne(
                Onde.Eq(e => e.Id, id) & Onde.Eq(e => e.Versao, versao) & Onde.Not(Onde.AnyIn(e => e.Ocupados, lugares)),
                Grava.PushEach(e => e.Ocupados, lugares).PushEach(e => e.Ingressos, ingressos))
            .ModifiedCount == 1;

        public bool Alterar(IngressoEvento evento, int versaoLida, int ocupadosLidos) =>
            _eventos.UpdateOne(
                Onde.Eq(e => e.Id, evento.Id) & Onde.Eq(e => e.Versao, versaoLida) & Onde.Size(e => e.Ocupados, ocupadosLidos),
                Grava.Set(e => e.Nome, evento.Nome)
                    .Set(e => e.Local, evento.Local)
                    .Set(e => e.Inicio, evento.Inicio)
                    .Set(e => e.Preco, evento.Preco)
                    .Set(e => e.Fileiras, evento.Fileiras)
                    .Inc(e => e.Versao, 1))
            .ModifiedCount == 1;

        public bool Entrar(string id, string codigo, DateTime agora) =>
            _eventos.UpdateOne(
                Onde.Eq(e => e.Id, id) & Onde.ElemMatch(e => e.Ingressos, i => i.Codigo == codigo && i.EntrouEm == null),
                Grava.Set("Ingressos.$.EntrouEm", agora))
            .ModifiedCount == 1;

        public IReadOnlyList<Comprador> Clientes(string busca)
        {
            // O BuscaTexto limita o tamanho do texto e trata os caracteres especiais.
            var filtro = Builders<DtoPessoa>.Filter.Eq(p => p.Cliente, true)
                & BuscaTexto.Filtro<DtoPessoa>(busca, p => p.NomeFantasia, p => p.RazaoSocial, p => p.Email);
            return Ler(filtro);
        }

        public Comprador? Cliente(string id) =>
            ObjectId.TryParse(id, out _)
                ? Ler(Builders<DtoPessoa>.Filter.Where(p => p.Id == id && p.Cliente)).FirstOrDefault()
                : null;

        // Só os campos usados saem do cadastro, e nada é gravado nele.
        private IReadOnlyList<Comprador> Ler(FilterDefinition<DtoPessoa> filtro) =>
            _pessoas.Find(filtro)
                .SortBy(p => p.NomeFantasia)
                .Limit(MaximoDeClientesNaBusca)
                .Project(p => new { p.Id, p.NomeFantasia, p.RazaoSocial, p.Email })
                .ToList()
                .Select(p => new Comprador(p.Id, string.IsNullOrWhiteSpace(p.NomeFantasia) ? p.RazaoSocial ?? "" : p.NomeFantasia, p.Email))
                .ToArray();
    }
}
