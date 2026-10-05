const fsp = require("node:fs/promises");
const { FotoVistoria } = require("../models");
const { verificarFoto } = require("../services/acessoArquivos.service");
const { resolverFoto } = require("../services/arquivo.service");

async function abrirFoto(req, res) {
    try {
        if (!/^\d+$/.test(req.params.id) || typeof req.query.token !== "string" || !verificarFoto(req.params.id, req.query.token)) {
            return res.status(403).json({ mensagem: "Link da foto inválido ou expirado." });
        }
    } catch {
        return res.status(403).json({ mensagem: "Link da foto inválido ou expirado. Atualize a tela." });
    }
    try {
        const foto = await FotoVistoria.findByPk(req.params.id);
        if (!foto) return res.status(404).json({ mensagem: "Foto não encontrada." });
        const local = resolverFoto(foto.caminho_arquivo);
        if (!local) return res.status(404).json({ mensagem: "Arquivo não encontrado no armazenamento. Verifique a migração." });
        await fsp.access(local.arquivo);
        res.set({
            "Content-Type": local.tipo,
            "Content-Disposition": "inline",
            "Cache-Control": "private, no-store",
            "Referrer-Policy": "no-referrer",
            "X-Robots-Tag": "noindex, nofollow",
        });
        return res.sendFile(local.arquivo);
    } catch (error) {
        if (error.code === "ENOENT") return res.status(404).json({ mensagem: "Arquivo não encontrado no armazenamento." });
        return res.status(500).json({ mensagem: "Erro ao abrir foto da vistoria." });
    }
}
module.exports = { abrirFoto };
