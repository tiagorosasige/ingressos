using System.Globalization;
using App.Models;
using Microsoft.AspNetCore.Mvc;

namespace App.Controllers
{
    /// <summary>Criação e edição de evento.</summary>
    public class EventoController : Controller
    {
        private readonly Bilheteria _bilheteria;

        public EventoController(Bilheteria bilheteria)
        {
            _bilheteria = bilheteria;
        }

        public IActionResult Index()
        {
            return View();
        }

        [HttpPost]
        [Consumes("application/json")]
        public IActionResult Salvar([FromBody] PedidoDeEvento? pedido)
        {
            if (pedido is null || !ModelState.IsValid)
                return BadRequest("Confira os campos.");

            var nome = pedido.Nome?.Trim();
            var local = pedido.Local?.Trim();
            // Os limites são o que cabe no desenho do ingresso.
            if (string.IsNullOrEmpty(nome) || nome.Length > 36)
                return BadRequest("Informe o nome, com até 36 letras.");
            if (string.IsNullOrEmpty(local) || local.Length > 30)
                return BadRequest("Informe o local, com até 30 letras.");
            if (!DateTime.TryParseExact($"{pedido.Data} {pedido.Hora}", "yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var data))
                return BadRequest("Informe a data e a hora.");
            if (pedido.Fileiras is < 1 or > 26)
                return BadRequest("Use de 1 a 26 fileiras.");
            if (pedido.PorFileira is < 1 or > 60)
                return BadRequest("Use de 1 a 60 lugares por fileira.");
            if (pedido.Preco is < 0 or > 100000)
                return BadRequest("Informe um preço de 0 a 100.000.");

            var (evento, erro) = _bilheteria.Salvar(pedido.Id, nome, data, local, Math.Round(pedido.Preco, 2), pedido.Fileiras, pedido.PorFileira);
            return evento is null ? Conflict(erro) : Json(evento);
        }
    }
}
