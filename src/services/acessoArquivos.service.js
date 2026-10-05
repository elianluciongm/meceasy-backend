// Links de visualização são emitidos somente por endpoints previamente autenticados.
const jwt = require("jsonwebtoken");
const API_PUBLICA = (process.env.MECEASY_API_PUBLIC_URL || "https://api.meceasy.com.br").replace(/\/$/, "");
const emissor = "meceasy";

function tokenFoto(id) {
    return jwt.sign({ finalidade: "VISTORIA", fotoId: Number(id) }, process.env.JWT_SECRET, {
        issuer: emissor, audience: "foto-vistoria", expiresIn: "2h",
    });
}
function caminhoTemporarioFoto(id) {
    return `/midia/vistoria/${Number(id)}?token=${encodeURIComponent(tokenFoto(id))}`;
}
function serializarFoto(foto) {
    const dados = typeof foto.toJSON === "function" ? foto.toJSON() : { ...foto };
    return { ...dados, caminho_arquivo: caminhoTemporarioFoto(dados.id) };
}
function verificarFoto(id, token) {
    const dados = jwt.verify(token, process.env.JWT_SECRET, { issuer: emissor, audience: "foto-vistoria" });
    return dados.finalidade === "VISTORIA" && Number(dados.fotoId) === Number(id);
}
function tokenPdf(id, versao) {
    return jwt.sign({ finalidade: "PDF_OS", ordemId: Number(id), versao: String(versao) }, process.env.JWT_SECRET, {
        issuer: emissor, audience: "pdf-compartilhado", expiresIn: "30d",
    });
}
function urlPdfCompartilhado(id, versao) {
    return `${API_PUBLICA}/pdf/compartilhado/${encodeURIComponent(tokenPdf(id, versao))}`;
}
function verificarPdf(token) {
    const dados = jwt.verify(token, process.env.JWT_SECRET, { issuer: emissor, audience: "pdf-compartilhado" });
    if (dados.finalidade !== "PDF_OS" || !Number.isSafeInteger(dados.ordemId) || dados.ordemId < 1 || !/^\d{1,16}$/.test(String(dados.versao))) {
        throw new Error("Link inválido.");
    }
    return dados;
}
module.exports = { API_PUBLICA, tokenFoto, caminhoTemporarioFoto, serializarFoto, verificarFoto, tokenPdf, urlPdfCompartilhado, verificarPdf };
