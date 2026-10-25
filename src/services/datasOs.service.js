// Os campos vêm de <input type="datetime-local"> em horário de Brasília.
// Persistimos como Date UTC, respeitando o formato usado pelos modelos atuais.
function converterDataHoraOficina(valor, campo = "Data e hora") {
    if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) {
        const erro = new Error(`${campo} inválida. Informe data e hora completas.`); erro.status = 400; throw erro;
    }
    const data = new Date(`${valor}:00-03:00`);
    const volta = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(data).replace(" ", "T");
    if (Number.isNaN(data.getTime()) || volta !== valor) {
        const erro = new Error(`${campo} inválida.`); erro.status = 400; throw erro;
    }
    return data;
}
// A tabela ordem_servico usa PostgreSQL TIMESTAMP WITHOUT TIME ZONE.
// Esses instantes são armazenados como UTC civil pelo Sequelize, mas o driver
// interpreta esse tipo como horário local do processo Node. Reconstruir o
// instante UTC pelos componentes civis impede deslocamento ao ler/editar.
function normalizarTimestampOs(valor) {
    if (!(valor instanceof Date) || Number.isNaN(valor.getTime())) return valor;
    return new Date(Date.UTC(
        valor.getFullYear(), valor.getMonth(), valor.getDate(),
        valor.getHours(), valor.getMinutes(), valor.getSeconds(), valor.getMilliseconds(),
    ));
}
function validarDataNaoFutura(valor, campo = "Data e hora") {
    // Tolerância para pequena diferença de relógio entre navegador e VPS.
    if (new Date(valor).getTime() > Date.now() + 60_000) {
        const erro = new Error(`${campo} não pode estar no futuro.`); erro.status = 400; throw erro;
    }
}
function validarOrdemCronologica(inicio, conclusao) {
    if (!inicio || !conclusao) return;
    if (new Date(conclusao).getTime() < new Date(inicio).getTime()) {
        const erro = new Error("A conclusão não pode ser anterior à data e hora de início da OS."); erro.status = 400; throw erro;
    }
}
module.exports = { converterDataHoraOficina, validarOrdemCronologica, validarDataNaoFutura, normalizarTimestampOs };
