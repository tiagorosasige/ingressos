using App.Models;
using Microsoft.AspNetCore.Mvc;

namespace App.Controllers
{
    /// <summary>A porta do evento.</summary>
    public class EntradaController : Controller
    {
        private readonly Bilheteria _bilheteria;

        public EntradaController(Bilheteria bilheteria)
        {
            _bilheteria = bilheteria;
        }

        public IActionResult Index()
        {
            return View();
        }

        // O mapa da porta devolve só lugares: nomes e códigos não saem daqui.
        [HttpGet]
        public IActionResult Casa(string id)
        {
            var casa = _bilheteria.Casa(id);
            return casa is null ? NotFound() : Json(casa);
        }

        [HttpPost]
        [Consumes("application/json")]
        public IActionResult Conferir([FromBody] PedidoDeEntrada? pedido)
        {
            var conferencia = _bilheteria.Entrar(pedido?.Codigo);
            var ingresso = conferencia.Ingresso;
            if (ingresso is null)
                return Json(new { situacao = "desconhecido" });

            return Json(new
            {
                situacao = conferencia.JaEntrou ? "repetido" : "liberado",
                hora = conferencia.Hora,
                eventoId = ingresso.EventoId,
                evento = conferencia.Evento,
                fileira = ingresso.Fileira,
                numero = ingresso.Numero,
                comprador = ingresso.Comprador.Nome
            });
        }
    }
}
