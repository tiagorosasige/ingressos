using VendaERP.Core;

var builder = WebApplication.CreateBuilder(args);


builder.Services.Configure<DBSettings>(builder.Configuration.GetSection("MongoConnection"));

builder.Services.AddSingleton<DBAccess>();

// Add services to the container.
builder.Services.AddControllersWithViews();

// Ingressos: com DADOS_DE_EXEMPLO=1 em desenvolvimento, tudo fica na memória e o banco não é aberto.
if (builder.Environment.IsDevelopment() && builder.Configuration["DADOS_DE_EXEMPLO"] == "1")
    builder.Services.AddSingleton<App.Models.IArmazem, App.Models.ArmazemEmMemoria>();
else
    builder.Services.AddSingleton<App.Models.IArmazem, App.Models.ArmazemNoErp>();
builder.Services.AddSingleton<App.Models.Bilheteria>();

var app = builder.Build();

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Dashboard/Error");
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles();

app.UseRouting();

app.UseAuthorization();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Dashboard}/{action=Index}/{id?}");

app.Run();
