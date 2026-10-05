const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

// Verifica o registro real das rotas sem precisar de conexão ao banco ou de uma
// requisição ao servidor de produção. Falha no CI se o endpoint POST desaparecer.
test("PDF: visualização, compartilhamento autenticado e link temporário público", () => {
    const arquivoRotas = path.resolve(__dirname, "../src/routes/pdf.routes.js");
    const originalLoad = Module._load;
    const rotas = [];
    const autenticar = () => {};
    const autorizarEquipe = () => {};
    const handlers = {
        gerarPdfOrdemServico() {},
        prepararCompartilhamentoPdf() {},
        abrirPdfCompartilhado() {},
    };
    const router = {
        get: (rota, ...callbacks) => rotas.push({ metodo: "GET", rota, callbacks }),
        post: (rota, ...callbacks) => rotas.push({ metodo: "POST", rota, callbacks }),
    };
    Module._load = function (pedido, parent, ...args) {
        if (parent?.filename === arquivoRotas) {
            if (pedido === "express") return { Router: () => router };
            if (pedido === "../middleware/auth.middleware") return autenticar;
            if (pedido === "../middleware/perfil.middleware") {
                return (...perfis) => {
                    assert.deepEqual(perfis, ["ADMINISTRADOR", "GERENTE", "MECANICO"]);
                    return autorizarEquipe;
                };
            }
            if (pedido === "../controllers/pdf.controller") return handlers;
        }
        return originalLoad.call(this, pedido, parent, ...args);
    };
    try {
        delete require.cache[arquivoRotas];
        assert.equal(require(arquivoRotas), router);
    } finally {
        Module._load = originalLoad;
        delete require.cache[arquivoRotas];
    }
    assert.deepEqual(rotas, [
        { metodo: "GET", rota: "/compartilhado/:token", callbacks: [handlers.abrirPdfCompartilhado] },
        { metodo: "GET", rota: "/ordem-servico/:id", callbacks: [autenticar, autorizarEquipe, handlers.gerarPdfOrdemServico] },
        { metodo: "POST", rota: "/ordem-servico/:id/compartilhar", callbacks: [autenticar, autorizarEquipe, handlers.prepararCompartilhamentoPdf] },
    ]);
});
