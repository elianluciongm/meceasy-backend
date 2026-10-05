// Arquivos operacionais NUNCA ficam dentro de src, public nem da pasta sincronizada pelo deploy.
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");

const RAIZ = path.resolve(
    process.env.MECEASY_STORAGE_DIR ||
    (process.env.NODE_ENV === "production" || process.env.USER === "meceasy" || fs.existsSync("/home/meceasy/htdocs/api.meceasy.com.br")
        ? "/home/meceasy/storage"
        : path.join(os.homedir(), ".meceasy", "storage"))
);
const LEGADO = path.resolve(__dirname, "../uploads/vistorias");
const pastas = Object.freeze({
    originais: path.join(RAIZ, "vistorias", "originais"),
    visualizacao: path.join(RAIZ, "vistorias", "visualizacao"),
    legado: path.join(RAIZ, "vistorias", "legado"),
    legadoPreview: path.join(RAIZ, "vistorias", "legado-preview"),
    pdfs: path.join(RAIZ, "pdfs"),
});

async function garantirPasta(pasta) {
    await fsp.mkdir(pasta, { recursive: true, mode: 0o700 });
    await fsp.chmod(pasta, 0o700);
}

async function salvarAtomicamente(destino, buffer) {
    await garantirPasta(path.dirname(destino));
    const temporario = `${destino}.${crypto.randomBytes(8).toString("hex")}.tmp`;
    try {
        await fsp.writeFile(temporario, buffer, { flag: "wx", mode: 0o600 });
        await fsp.rename(temporario, destino);
    } catch (error) {
        await fsp.rm(temporario, { force: true }).catch(() => {});
        throw error;
    }
    return destino;
}

function idSeguro(id) {
    return Number.isSafeInteger(Number(id)) && Number(id) > 0 ? Number(id) : null;
}

// Aceita somente os dois formatos gravados pelo MecEasy (antigo e novo).
function resolverFoto(caminho) {
    if (typeof caminho !== "string") return null;
    const novo = /^vistorias\/visualizacao\/([a-f0-9]{32}\.webp)$/i.exec(caminho);
    if (novo) return { arquivo: path.join(pastas.visualizacao, novo[1]), tipo: "image/webp" };

    const antigo = /^\/uploads\/vistorias\/([a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp))$/i.exec(caminho);
    if (!antigo) return null; // Sem traversal, caminhos absolutos arbitrários ou URL externa.
    const nome = antigo[1];
    const preview = path.join(pastas.legadoPreview, `${nome}.webp`);
    if (fs.existsSync(preview)) return { arquivo: preview, tipo: "image/webp" };
    const tipo = /\.png$/i.test(nome) ? "image/png" : /\.webp$/i.test(nome) ? "image/webp" : "image/jpeg";
    const migrado = path.join(pastas.legado, nome);
    if (fs.existsSync(migrado)) return { arquivo: migrado, tipo };
    // Compatibilidade temporária enquanto o roteiro de migração ainda não foi executado.
    const anterior = path.join(LEGADO, nome);
    return fs.existsSync(anterior) ? { arquivo: anterior, tipo } : null;
}

async function salvarFotoVistoria(buffer, mimeDeclarado) {
    if (!Buffer.isBuffer(buffer) || !buffer.length || buffer.length > 15 * 1024 * 1024) {
        const error = new Error("Imagem vazia ou maior que 15 MB."); error.status = 400; throw error;
    }
    // Importação tardia permite executar testes do módulo de caminhos sem baixar dependências nativas.
    const sharp = require("sharp");
    let metadata;
    try { metadata = await sharp(buffer, { limitInputPixels: 50_000_000 }).metadata(); }
    catch { const e = new Error("A imagem enviada não pôde ser processada."); e.status = 400; throw e; }
    if (!["jpeg", "png", "webp"].includes(metadata.format) || !["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(mimeDeclarado)) {
        const e = new Error("Formato de imagem não permitido. Use JPG, PNG ou WebP."); e.status = 400; throw e;
    }
    const id = crypto.randomBytes(16).toString("hex");
    const ext = { jpeg: "jpg", png: "png", webp: "webp" }[metadata.format];
    const original = path.join(pastas.originais, `${id}.${ext}`);
    const preview = path.join(pastas.visualizacao, `${id}.webp`);
    // A prova original é mantida byte a byte; a miniatura de exibição é WebP alta qualidade,
    // sem metadados EXIF/GPS, e limitada a 2200 px. Não altera a imagem de evidência.
    const previewBytes = await sharp(buffer, { limitInputPixels: 50_000_000 })
        .rotate()
        .resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 93, effort: 5 })
        .toBuffer();
    try {
        await salvarAtomicamente(original, buffer);
        await salvarAtomicamente(preview, previewBytes);
    } catch (error) {
        await Promise.all([fsp.rm(original, { force: true }), fsp.rm(preview, { force: true })]);
        throw error;
    }
    return {
        caminho: `vistorias/visualizacao/${id}.webp`,
        original, preview,
        originalBytes: buffer.length, previewBytes: previewBytes.length,
    };
}

async function removerFotoNaoRegistrada(arquivos) {
    await Promise.all([arquivos?.original, arquivos?.preview].filter(Boolean).map((p) => fsp.rm(p, { force: true })));
}

function caminhoPdf(id, versao) {
    if (!idSeguro(id) || !/^\d{1,16}$/.test(String(versao))) return null;
    return path.join(pastas.pdfs, `os-${Number(id)}-${versao}.pdf`);
}

module.exports = {
    RAIZ, pastas, LEGADO, garantirPasta, salvarAtomicamente, resolverFoto,
    salvarFotoVistoria, removerFotoNaoRegistrada, caminhoPdf, idSeguro,
};
