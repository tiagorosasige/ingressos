using System.Diagnostics;
using App.Models;

var falhas = 0;
var total = 0;

void Testar(string nome, Func<bool> teste)
{
    total++;
    bool passou;
    try { passou = teste(); }
    catch (Exception erro) { passou = false; Console.WriteLine($"  {erro.GetType().Name}: {erro.Message}"); }
    if (!passou) falhas++;
    Console.WriteLine($"{(passou ? "OK    " : "FALHOU")} {nome}");
}

// Cada teste começa com os exemplos intactos.
(Bilheteria, ArmazemEmMemoria) Nova()
{
    var armazem = new ArmazemEmMemoria();
    return (new Bilheteria(armazem), armazem);
}

(Evento Evento, IngressoEvento Documento) Criar(Bilheteria bilheteria, ArmazemEmMemoria armazem, decimal preco)
{
    var (evento, _) = bilheteria.Salvar(null, "Teste", new DateTime(2027, 5, 10, 20, 0, 0), "Sala", preco, 3, 10);
    return (evento!, armazem.Buscar(evento!.Id)!);
}

// Solta duas ações no mesmo instante, cada uma numa linha de execução.
T[] AoMesmoTempo<T>(Func<T> acao)
{
    using var largada = new Barrier(2);
    var resultados = new T[2];
    var linhas = Enumerable.Range(0, 2)
        .Select(i => new Thread(() => { largada.SignalAndWait(); resultados[i] = acao(); }))
        .ToList();
    linhas.ForEach(l => l.Start());
    linhas.ForEach(l => l.Join());
    return resultados;
}

var comprador = new Comprador("c1", "Ana Exemplo", "ana@example.com");

Testar("dois vendedores leram o lugar livre: só o primeiro vende", () =>
{
    var (bilheteria, armazem) = Nova();
    var (evento, _) = Criar(bilheteria, armazem, 40m);
    // Os dois abrem o evento antes de qualquer venda.
    var primeiro = armazem.Buscar(evento.Id)!;
    var segundo = armazem.Buscar(evento.Id)!;

    var venda = bilheteria.Vender(primeiro, comprador, new[] { "B-4" });
    var recusa = bilheteria.Vender(segundo, comprador, new[] { "B-4", "B-5" });

    var depois = armazem.Buscar(evento.Id)!;
    return venda.Ingressos?.Count == 1 && recusa.Ingressos is null && recusa.Erro is not null
        && depois.Ocupados.SequenceEqual(new[] { "B-4" }) && depois.Ingressos.Count == 1;
});

Testar("dois vendedores ao mesmo tempo, 500 disputas: sempre uma venda", () =>
{
    for (var n = 0; n < 500; n++)
    {
        var (bilheteria, armazem) = Nova();
        var (evento, _) = Criar(bilheteria, armazem, 40m);
        var vendas = AoMesmoTempo(() => bilheteria.Vender(armazem.Buscar(evento.Id)!, comprador, new[] { "A-1" }));
        if (vendas.Count(v => v.Ingressos is not null) != 1 || armazem.Buscar(evento.Id)!.Ingressos.Count != 1)
            return false;
    }
    return true;
});

Testar("o mesmo ingresso lido duas vezes: entra uma, depois 'já entrou' com a mesma hora", () =>
{
    var (bilheteria, armazem) = Nova();
    var (_, documento) = Criar(bilheteria, armazem, 40m);
    var codigo = bilheteria.Vender(documento, comprador, new[] { "A-1" }).Ingressos![0].Codigo;

    var primeira = bilheteria.Entrar(codigo);
    var segunda = bilheteria.Entrar(codigo.Replace("-", "").ToLowerInvariant());

    return primeira.Ingresso is not null && !primeira.JaEntrou
        && segunda.Ingresso is not null && segunda.JaEntrou
        && primeira.Hora == segunda.Hora && primeira.Hora!.Value.Offset == TimeSpan.FromHours(-3);
});

Testar("o mesmo ingresso em dois celulares, 500 disputas: sempre uma entrada", () =>
{
    for (var n = 0; n < 500; n++)
    {
        var (bilheteria, armazem) = Nova();
        var (_, documento) = Criar(bilheteria, armazem, 40m);
        var codigo = bilheteria.Vender(documento, comprador, new[] { "A-1" }).Ingressos![0].Codigo;
        if (AoMesmoTempo(() => bilheteria.Entrar(codigo)).Count(c => !c.JaEntrou) != 1)
            return false;
    }
    return true;
});

Testar("código que não existe não é encontrado e não registra entrada", () =>
{
    var (bilheteria, armazem) = Nova();
    var (evento, documento) = Criar(bilheteria, armazem, 40m);
    bilheteria.Vender(documento, comprador, new[] { "A-1" });

    var semIngresso = new[] { "00000-00000-00000-00000", "abc", "", null }
        .All(codigo => bilheteria.Entrar(codigo) is { Ingresso: null, Hora: null });
    return semIngresso && bilheteria.Casa(evento.Id)!.Entraram.Count == 0;
});

Testar("total da venda: três lugares a R$ 40,50 dão R$ 121,50", () =>
{
    var (bilheteria, armazem) = Nova();
    var (_, documento) = Criar(bilheteria, armazem, 40.50m);
    var venda = bilheteria.Vender(documento, comprador, new[] { "A-1", "B-2", "C-3" });
    return venda.Ingressos!.Sum(i => i.Preco) == 121.50m;
});

Testar("total da venda: frente (R$ 84) e fundo (R$ 60) dão R$ 144; lugar repetido conta uma vez", () =>
{
    var (bilheteria, armazem) = Nova();
    // Evento próprio, com todos os lugares livres. Das três fileiras, só a A é da frente (40% a mais).
    var evento = new IngressoEvento { Nome = "Teste", Preco = 60m, FrenteMaisCara = true, Fileiras = new() { 10, 10, 10 } };
    armazem.Criar(evento);

    var venda = bilheteria.Vender(evento, comprador, new[] { "A-1", "C-1", "C-1" });
    return venda.Ingressos!.Count == 2 && venda.Ingressos.Sum(i => i.Preco) == 144m;
});

// O gerador de QR Code é TypeScript: roda no Node, sem pacotes.
var pasta = new DirectoryInfo(AppContext.BaseDirectory);
while (pasta is not null && !File.Exists(Path.Combine(pasta.FullName, "front", "src", "app", "qr.ts")))
    pasta = pasta.Parent;

Testar("QR Code (ver as linhas abaixo)", () =>
{
    var node = new ProcessStartInfo("node") { UseShellExecute = false };
    node.ArgumentList.Add(Path.Combine(pasta!.FullName, "Testes", "qr.mjs"));
    node.ArgumentList.Add(Path.Combine(pasta.FullName, "front", "src", "app", "qr.ts"));
    using var processo = Process.Start(node)!;
    if (!processo.WaitForExit(60_000))
    {
        processo.Kill();
        return false;
    }
    return processo.ExitCode == 0;
});

Console.WriteLine($"\n{total - falhas} de {total} testes passaram.");
return falhas == 0 ? 0 : 1;
