namespace App.Models
{
    public static class MapaDeFileiras
    {
        /// <summary>Fileiras A, B, C… com os preços e o que já foi vendido.</summary>
        public static IReadOnlyList<Fileira> Montar(IngressoEvento evento)
        {
            var vendidos = evento.Ocupados.ToHashSet();
            // Onde a frente é mais cara, o terço da frente custa 40% a mais.
            var daFrente = evento.FrenteMaisCara ? (evento.Fileiras.Count + 2) / 3 : 0;

            return evento.Fileiras
                .Select((tamanho, f) =>
                {
                    var letra = ((char)('A' + f)).ToString();
                    return new Fileira(
                        letra,
                        f < daFrente ? Math.Round(evento.Preco * 1.4m) : evento.Preco,
                        Enumerable.Range(1, tamanho).Select(numero => new Lugar(numero, vendidos.Contains($"{letra}-{numero}"))).ToArray());
                })
                .ToArray();
        }
    }
}
