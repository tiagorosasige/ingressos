namespace App.Models
{
    public record Comprador(string Id, string Nome, string? Email);

    public record PedidoDeVenda(string? EventoId, string? ClienteId, List<string>? Lugares);

    public record IngressoEmitido(string Codigo, string EventoId, string Fileira, int Numero, decimal Preco, Comprador Comprador);

    public record PedidoDeEntrada(string? Codigo);

    /// <summary>Ingresso é nulo quando o código não existe. JaEntrou indica que Hora é de uma entrada anterior.</summary>
    public record Conferencia(IngressoEmitido? Ingresso, string? Evento, bool JaEntrou, DateTimeOffset? Hora);

    /// <summary>A casa de um evento: o mapa e os lugares ("A-1") de quem já entrou.</summary>
    public record Casa(IReadOnlyList<Fileira> Fileiras, IReadOnlyList<string> Entraram);
}
