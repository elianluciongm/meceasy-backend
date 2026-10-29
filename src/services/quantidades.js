// Quantidades em até 3 casas decimais, sem arredondar entradas inválidas.
function quantidadeDecimal(valor, campo = "Quantidade", permitirZero = false) {
    const texto = typeof valor === "number" ? String(valor) : String(valor ?? "").trim();
    const normalizado = texto.replace(",", ".");
    const numero = Number(normalizado);
    if (!/^\d+(?:\.\d{1,3})?$/.test(normalizado) || !Number.isFinite(numero) ||
        (permitirZero ? numero < 0 : numero <= 0) || numero > 999999999) {
        const erro = new Error(`${campo} deve ser ${permitirZero ? "maior ou igual a zero" : "maior que zero"}, com até 3 casas decimais.`);
        erro.status = 400;
        throw erro;
    }
    return numero;
}
function arredondarQuantidade(valor) { return Math.round((Number(valor) + Number.EPSILON) * 1000) / 1000; }
// O PostgreSQL retorna NUMERIC(12,3) como string (ex.: "3.500" = 3,5).
// Usar apenas para apresentar quantidades, nunca para calcular ou salvar.
function mostrarQuantidade(valor) {
    return Number(valor ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}
module.exports = { quantidadeDecimal, arredondarQuantidade, mostrarQuantidade };
