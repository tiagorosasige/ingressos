using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;
using VendaERP.Core;

namespace App.Models
{
    /// <summary>
    /// Um evento com tudo o que é dele, num documento só (coleção IngressoEvento).
    /// Vender e registrar a entrada viram uma gravação condicional, que o MongoDB faz de uma vez.
    /// </summary>
    public class IngressoEvento : Entity
    {
        public string Categoria { get; set; } = "Evento";
        public string Nome { get; set; } = "";
        public string Local { get; set; } = "";

        /// <summary>Instante em UTC; é mostrado no horário de Brasília.</summary>
        [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
        public DateTime Inicio { get; set; }

        [BsonRepresentation(BsonType.Decimal128)]
        public decimal Preco { get; set; }

        public bool FrenteMaisCara { get; set; }

        /// <summary>Quantos lugares tem cada fileira, da frente para trás.</summary>
        public List<int> Fileiras { get; set; } = new();

        /// <summary>Lugares vendidos ("A-1"). Um lugar só entra aqui se ainda não estiver.</summary>
        public List<string> Ocupados { get; set; } = new();

        public List<BilheteVendido> Ingressos { get; set; } = new();

        /// <summary>Sobe a cada edição: venda feita sobre o mapa antigo é recusada.</summary>
        public int Versao { get; set; }
    }

    public class BilheteVendido
    {
        public string Codigo { get; set; } = "";
        public string Fileira { get; set; } = "";
        public int Numero { get; set; }

        [BsonRepresentation(BsonType.Decimal128)]
        public decimal Preco { get; set; }

        /// <summary>Id do cliente no cadastro do ERP, com nome e e-mail como estavam na venda.</summary>
        public string ClienteId { get; set; } = "";
        public string Nome { get; set; } = "";
        public string? Email { get; set; }

        [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
        public DateTime VendidoEm { get; set; }

        [BsonDateTimeOptions(Kind = DateTimeKind.Utc)]
        public DateTime? EntrouEm { get; set; }
    }
}
