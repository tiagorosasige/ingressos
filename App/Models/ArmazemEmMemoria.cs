namespace App.Models
{
    /// <summary>Os dados de exemplo. As mesmas condições do banco, garantidas por uma trava.</summary>
    public class ArmazemEmMemoria : IArmazem
    {
        private static readonly Comprador[] Cadastro =
        {
            new("c1", "Ana Exemplo", "ana@example.com"),
            new("c2", "Bruno Exemplo", "bruno@example.com"),
            new("c3", "Carla Exemplo", "carla@example.com"),
        };

        private readonly object _trava = new();
        private readonly Dictionary<string, IngressoEvento> _eventos = Exemplos.Eventos().ToDictionary(e => e.Id);

        public IReadOnlyList<IngressoEvento> Eventos()
        {
            lock (_trava) return _eventos.Values.Select(Copia).ToArray();
        }

        public IngressoEvento? Buscar(string id)
        {
            lock (_trava) return _eventos.TryGetValue(id, out var evento) ? Copia(evento) : null;
        }

        public IngressoEvento? BuscarPorCodigo(string codigo)
        {
            lock (_trava)
            {
                var evento = _eventos.Values.FirstOrDefault(e => e.Ingressos.Any(i => i.Codigo == codigo));
                return evento is null ? null : Copia(evento);
            }
        }

        public void Criar(IngressoEvento evento)
        {
            lock (_trava)
            {
                evento.Id = Guid.NewGuid().ToString("N");
                _eventos.Add(evento.Id, Copia(evento));
            }
        }

        public bool Vender(string id, int versao, IReadOnlyList<string> lugares, IReadOnlyList<BilheteVendido> ingressos)
        {
            lock (_trava)
            {
                var evento = _eventos[id];
                if (evento.Versao != versao || evento.Ocupados.Intersect(lugares).Any())
                    return false;
                evento.Ocupados.AddRange(lugares);
                evento.Ingressos.AddRange(ingressos);
                return true;
            }
        }

        public bool Alterar(IngressoEvento alterado, int versaoLida, int ocupadosLidos)
        {
            lock (_trava)
            {
                var evento = _eventos[alterado.Id];
                if (evento.Versao != versaoLida || evento.Ocupados.Count != ocupadosLidos)
                    return false;
                (evento.Nome, evento.Local, evento.Inicio, evento.Preco) = (alterado.Nome, alterado.Local, alterado.Inicio, alterado.Preco);
                evento.Fileiras = alterado.Fileiras.ToList();
                evento.Versao++;
                return true;
            }
        }

        public bool Entrar(string id, string codigo, DateTime agora)
        {
            lock (_trava)
            {
                var ingresso = _eventos[id].Ingressos.FirstOrDefault(i => i.Codigo == codigo && i.EntrouEm is null);
                if (ingresso is null)
                    return false;
                ingresso.EntrouEm = agora;
                return true;
            }
        }

        public IReadOnlyList<Comprador> Clientes(string busca) =>
            Cadastro.Where(c => $"{c.Nome} {c.Email}".Contains(busca, StringComparison.OrdinalIgnoreCase)).ToArray();

        public Comprador? Cliente(string id) => Cadastro.FirstOrDefault(c => c.Id == id);

        // Quem lê recebe uma foto: mudanças só acontecem pelos métodos acima.
        private static IngressoEvento Copia(IngressoEvento e) => new()
        {
            Id = e.Id,
            Categoria = e.Categoria,
            Nome = e.Nome,
            Local = e.Local,
            Inicio = e.Inicio,
            Preco = e.Preco,
            FrenteMaisCara = e.FrenteMaisCara,
            Versao = e.Versao,
            Fileiras = e.Fileiras.ToList(),
            Ocupados = e.Ocupados.ToList(),
            Ingressos = e.Ingressos.Select(i => new BilheteVendido
            {
                Codigo = i.Codigo,
                Fileira = i.Fileira,
                Numero = i.Numero,
                Preco = i.Preco,
                ClienteId = i.ClienteId,
                Nome = i.Nome,
                Email = i.Email,
                VendidoEm = i.VendidoEm,
                EntrouEm = i.EntrouEm
            }).ToList()
        };
    }
}
