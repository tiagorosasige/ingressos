namespace App.Models
{
    /// <summary>Eventos inventados, só em memória.</summary>
    public static class Exemplos
    {
        public static IEnumerable<IngressoEvento> Eventos() => new[]
        {
            Novo("1", "Teatro", "A Última Sessão do Farol", new DateTime(2027, 1, 16, 20, 0, 0), "Teatro da Ladeira", 312, 400, 60m),
            Novo("2", "Show", "Maré Alta Acústico", new DateTime(2027, 2, 6, 18, 0, 0), "Concha das Dunas", 431, 520, 80m),
            Novo("3", "Infantil", "O Dragão que Tinha Soluço", new DateTime(2027, 1, 24, 10, 30, 0), "Casa de Cultura Pipa", 120, 120, 30m),
            Novo("4", "Conferência", "Código & Café 2027", new DateTime(2027, 3, 12, 9, 0, 0), "Centro de Convenções Aurora", 138, 600, 150m),
            Novo("5", "Gastronomia", "Jantar às Cegas", new DateTime(2027, 2, 19, 19, 30, 0), "Cozinha do Porão", 34, 36, 180m),
            Novo("6", "Cinema", "Cinema sob as Estrelas", new DateTime(2027, 4, 3, 19, 0, 0), "Praça do Relógio", 57, 240, 25m),
        };

        private static IngressoEvento Novo(string id, string categoria, string nome, DateTime data, string local, int vendidos, int lugares, decimal preco)
        {
            var tamanhos = Tamanhos(lugares);
            var sorteio = new Random(int.Parse(id));

            // Vende primeiro a frente e o meio, com alguma variação. O mesmo evento sai sempre igual.
            var ocupados = tamanhos
                .SelectMany((tamanho, f) => Enumerable.Range(1, tamanho).Select(numero => new
                {
                    Chave = $"{(char)('A' + f)}-{numero}",
                    Peso = (double)f / tamanhos.Count
                        + Math.Abs(numero - (tamanho + 1) / 2.0) / tamanho
                        + sorteio.NextDouble() * 0.6
                }))
                .OrderBy(x => x.Peso)
                .Take(vendidos)
                .Select(x => x.Chave)
                .ToList();

            return new IngressoEvento
            {
                Id = id,
                Categoria = categoria,
                Nome = nome,
                Local = local,
                Inicio = Brasilia.ParaUtc(data),
                Preco = preco,
                FrenteMaisCara = true,
                Fileiras = tamanhos,
                Ocupados = ocupados
            };
        }

        // As fileiras de trás são maiores, porque a curva é mais aberta.
        private static List<int> Tamanhos(int lugares)
        {
            var quantas = Math.Clamp((int)Math.Round(Math.Sqrt(lugares / 2.5)), 1, 26);
            var pesos = Enumerable.Range(10, quantas).ToArray();
            var tamanhos = pesos.Select(peso => lugares * peso / pesos.Sum()).ToList();
            var sobra = lugares - tamanhos.Sum();
            for (var i = 0; i < sobra; i++)
                tamanhos[quantas - 1 - i % quantas]++;
            return tamanhos;
        }
    }
}
