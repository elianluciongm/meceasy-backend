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
function validarOrdemCronologica(inicio, conclusao) {
    if (!inicio || !conclusao) return;
    if (new Date(conclusao).getTime() < new Date(inicio).getTime()) {
        const erro = new Error("A conclusão não pode ser anterior à data e hora de início da OS."); erro.status = 400; throw erro;
    }
}
module.exports = { converterDataHoraOficina, validarOrdemCronologica };
