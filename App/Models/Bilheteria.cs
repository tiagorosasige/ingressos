using System.Security.Cryptography;

namespace App.Models
{
    /// <summary>As regras da bilheteria, iguais no banco do ERP e na memória.</summary>
    public class Bilheteria
    {
        // Sem I, L, O e U, para ninguém confundir ao digitar o código.
        private const string Alfabeto = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

        private readonly IArmazem _armazem;

        public Bilheteria(IArmazem armazem)
        {
            _armazem = armazem;
        }

        public IReadOnlyList<Evento> Eventos() => _armazem.Eventos().OrderBy(e => e.Inicio).Select(Resumo).ToArray();

        public IReadOnlyList<Fileira>? Mapa(string id)
        {
            var evento = _armazem.Buscar(id);
            return evento is null ? null : Fileiras(evento);
        }

        public Casa? Casa(string id)
        {
            var evento = _armazem.Buscar(id);
            if (evento is null)
                return null;
            var entraram = evento.Ingressos.Where(i => i.EntrouEm is not null).Select(i => $"{i.Fileira}-{i.Numero}").ToArray();
            return new Casa(Fileiras(evento), entraram);
        }

        public IReadOnlyList<Comprador> Clientes(string? busca)
        {
            // Sem pelo menos duas letras, o cadastro não é listado.
            var texto = busca?.Trim() ?? "";
            return texto.Length < 2 ? Array.Empty<Comprador>() : _armazem.Clientes(texto);
        }

        /// <summary>Vende todos os lugares pedidos ou nenhum.</summary>
        public (IReadOnlyList<IngressoEmitido>? Ingressos, string? Erro) Vender(IngressoEvento evento, Comprador comprador, IEnumerable<string> pedidos)
        {
            var lugares = pedidos.Distinct().ToArray();
            var mapa = Fileiras(evento)
                .SelectMany(f => f.Lugares.Select(l => (Chave: $"{f.Letra}-{l.Numero}", Fileira: f, Lugar: l)))
                .Where(x => !x.Lugar.Vendido)
                .ToDictionary(x => x.Chave);
            const string ocupado = "Um dos lugares não está mais livre.";
            if (lugares.Any(l => !mapa.ContainsKey(l)))
                return (null, ocupado);

            var agora = DateTime.UtcNow;
            var ingressos = lugares.Select(l => new BilheteVendido
            {
                Codigo = NovoCodigo(),
                Fileira = mapa[l].Fileira.Letra,
                Numero = mapa[l].Lugar.Numero,
                Preco = mapa[l].Fileira.Preco,
                ClienteId = comprador.Id,
                Nome = comprador.Nome,
                Email = comprador.Email,
                VendidoEm = agora
            }).ToArray();

            if (!_armazem.Vender(evento.Id, evento.Versao, lugares, ingressos))
                return (null, ocupado);

            return (ingressos.Select(i => new IngressoEmitido(i.Codigo, evento.Id, i.Fileira, i.Numero, i.Preco, comprador)).ToArray(), null);
        }

        /// <summary>Cria (sem Id) ou altera um evento. Um lugar vendido nunca sai do mapa.</summary>
        public (Evento? Evento, string? Erro) Salvar(string? id, string nome, DateTime dataDeBrasilia, string local, decimal preco, int fileiras, int porFileira)
        {
            var uniforme = Enumerable.Repeat(porFileira, fileiras).ToList();

            if (string.IsNullOrEmpty(id))
            {
                var novo = new IngressoEvento { Nome = nome, Local = local, Inicio = Brasilia.ParaUtc(dataDeBrasilia), Preco = preco, Fileiras = uniforme };
                _armazem.Criar(novo);
                return (Resumo(novo), null);
            }

            var evento = _armazem.Buscar(id);
            if (evento is null)
                return (null, "Evento não encontrado.");

            var (versao, ocupados) = (evento.Versao, evento.Ocupados.Count);
            // Sem mexer nas quantidades, o desenho atual fica, mesmo com fileiras de tamanhos diferentes.
            if (fileiras != evento.Fileiras.Count || porFileira != evento.Fileiras.Max())
                evento.Fileiras = uniforme;

            var cabem = Fileiras(evento).SelectMany(f => f.Lugares.Select(l => $"{f.Letra}-{l.Numero}")).ToHashSet();
            if (!evento.Ocupados.All(cabem.Contains))
                return (null, "Esse desenho tiraria lugares já vendidos.");

            (evento.Nome, evento.Local, evento.Inicio, evento.Preco) = (nome, local, Brasilia.ParaUtc(dataDeBrasilia), preco);
            return _armazem.Alterar(evento, versao, ocupados)
                ? (Resumo(evento), null)
                : (null, "O evento mudou enquanto você editava. Confira e salve de novo.");
        }

        /// <summary>Confere o código e, se for a primeira vez, registra a entrada.</summary>
        public Conferencia Entrar(string? digitado)
        {
            var codigo = Normalizar(digitado);
            var evento = _armazem.BuscarPorCodigo(codigo);
            if (evento is null)
                return new Conferencia(null, null, false, null);

            var agora = DateTime.UtcNow;
            // Quem decide é a gravação: entre dois celulares, só um consegue.
            var liberado = _armazem.Entrar(evento.Id, codigo, agora);
            var ingresso = (liberado ? evento : _armazem.Buscar(evento.Id)!).Ingressos.First(i => i.Codigo == codigo);
            var hora = Brasilia.Instante(liberado ? agora : ingresso.EntrouEm!.Value);
            var emitido = new IngressoEmitido(codigo, evento.Id, ingresso.Fileira, ingresso.Numero, ingresso.Preco,
                new Comprador(ingresso.ClienteId, ingresso.Nome, ingresso.Email));
            return new Conferencia(emitido, evento.Nome, !liberado, hora);
        }

        private static IReadOnlyList<Fileira> Fileiras(IngressoEvento evento) => MapaDeFileiras.Montar(evento);

        private static Evento Resumo(IngressoEvento e) => new(
            e.Id, e.Categoria, e.Nome, Brasilia.Local(e.Inicio), e.Local,
            e.Ocupados.Count, e.Fileiras.Sum(), e.Preco, e.FrenteMaisCara);

        // Aceita o código digitado sem hífen, em minúsculas, ou com O, I e L no lugar de 0 e 1.
        private static string Normalizar(string? digitado)
        {
            var letras = (digitado ?? "").ToUpperInvariant()
                .Where(char.IsLetterOrDigit)
                .Select(c => c switch { 'O' => '0', 'I' or 'L' => '1', _ => c })
                .ToArray();
            return string.Join("-", letras.Chunk(5).Select(grupo => new string(grupo)));
        }

        // 20 caracteres sorteados (100 bits) por um gerador criptográfico: repetir é praticamente impossível.
        private static string NovoCodigo()
        {
            var letras = Enumerable.Range(0, 20).Select(_ => Alfabeto[RandomNumberGenerator.GetInt32(Alfabeto.Length)]);
            return string.Join("-", letras.Chunk(5).Select(grupo => new string(grupo)));
        }
    }
}
