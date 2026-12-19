namespace App.Models
{
    /// <summary>Onde os eventos ficam. As gravações condicionais devolvem false se a condição não valeu.</summary>
    public interface IArmazem
    {
        IReadOnlyList<IngressoEvento> Eventos();
        IngressoEvento? Buscar(string id);
        IngressoEvento? BuscarPorCodigo(string codigo);
        void Criar(IngressoEvento evento);

        /// <summary>Grava a venda se o mapa não mudou e nenhum dos lugares foi ocupado.</summary>
        bool Vender(string id, int versao, IReadOnlyList<string> lugares, IReadOnlyList<BilheteVendido> ingressos);

        /// <summary>Grava a edição se ninguém editou nem vendeu desde a leitura.</summary>
        bool Alterar(IngressoEvento evento, int versaoLida, int ocupadosLidos);

        /// <summary>Registra a entrada se o ingresso ainda não entrou.</summary>
        bool Entrar(string id, string codigo, DateTime agora);

        /// <summary>Clientes do cadastro. Só leitura.</summary>
        IReadOnlyList<Comprador> Clientes(string busca);
        Comprador? Cliente(string id);
    }
}
