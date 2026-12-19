namespace App.Models
{
    /// <summary>O evento como a tela o vê. Data é a hora de Brasília.</summary>
    public record Evento(string Id, string Categoria, string Nome, DateTime Data, string Local, int Vendidos, int Lugares, decimal Preco, bool FrenteMaisCara);

    public record PedidoDeEvento(string? Id, string? Nome, string? Data, string? Hora, string? Local, int Fileiras, int PorFileira, decimal Preco);

    public record Lugar(int Numero, bool Vendido);

    public record Fileira(string Letra, decimal Preco, IReadOnlyList<Lugar> Lugares);
}
