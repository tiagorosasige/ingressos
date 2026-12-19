using App.Models;
using Microsoft.AspNetCore.Mvc;

namespace App.Controllers
{
    public class EventosController : Controller
    {
        private readonly Bilheteria _bilheteria;
        private readonly IArmazem _armazem;

        public EventosController(Bilheteria bilheteria, IArmazem armazem)
        {
            _bilheteria = bilheteria;
            _armazem = armazem;
        }

        [HttpGet]
        public IActionResult Lista()
        {
            return Json(_bilheteria.Eventos());
        }

        [HttpGet]
        public IActionResult Mapa(string id)
        {
            var mapa = _bilheteria.Mapa(id);
            return mapa is null ? NotFound() : Json(mapa);
        }

        [HttpGet]
        public IActionResult Clientes(string? busca)
        {
            return Json(_bilheteria.Clientes(busca));
        }

        // Só aceita JSON, que outro site não consegue enviar por um formulário.
        [HttpPost]
        [Consumes("application/json")]
        public IActionResult Vender([FromBody] PedidoDeVenda? pedido)
        {
            var evento = pedido?.EventoId is null ? null : _armazem.Buscar(pedido.EventoId);
            if (evento is null)
                return NotFound();

            // Nome e e-mail vêm do cadastro, não do que a tela mandou.
            var comprador = _armazem.Cliente(pedido!.ClienteId ?? "");
            if (comprador is null)
                return BadRequest("Escolha um cliente do cadastro.");
            if (pedido.Lugares is null || pedido.Lugares.Count == 0)
                return BadRequest("Escolha ao menos um lugar.");

            var (ingressos, erro) = _bilheteria.Vender(evento, comprador, pedido.Lugares);
            return ingressos is null ? Conflict(erro) : Json(ingressos);
        }
    }
}
