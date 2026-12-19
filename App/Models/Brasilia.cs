namespace App.Models
{
    /// <summary>Horário de Brasília, qualquer que seja o fuso do servidor ou do aparelho.</summary>
    public static class Brasilia
    {
        private static readonly TimeZoneInfo Fuso = Achar();

        /// <summary>Hora de Brasília digitada na tela, para o instante em UTC.</summary>
        public static DateTime ParaUtc(DateTime local) =>
            TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(local, DateTimeKind.Unspecified), Fuso);

        /// <summary>Data e hora de Brasília, sem fuso, para mostrar como está.</summary>
        public static DateTime Local(DateTime utc) =>
            DateTime.SpecifyKind(TimeZoneInfo.ConvertTimeFromUtc(utc, Fuso), DateTimeKind.Unspecified);

        /// <summary>O instante com o fuso de Brasília junto.</summary>
        public static DateTimeOffset Instante(DateTime utc) =>
            TimeZoneInfo.ConvertTime(new DateTimeOffset(DateTime.SpecifyKind(utc, DateTimeKind.Utc)), Fuso);

        private static TimeZoneInfo Achar()
        {
            // O nome do fuso muda entre Linux e Windows.
            try { return TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo"); }
            catch (TimeZoneNotFoundException) { return TimeZoneInfo.FindSystemTimeZoneById("E. South America Standard Time"); }
        }
    }
}
