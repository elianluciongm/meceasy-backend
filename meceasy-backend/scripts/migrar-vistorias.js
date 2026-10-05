#!/usr/bin/env node
// Migração não destrutiva: mantém os caminhos antigos no PostgreSQL.
// Rode após copiar os arquivos da pasta antiga (o deploy faz cópia preventiva antes de --delete).
const fsp = require("node:fs/promises");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const sharp = require("sharp");
const { LEGADO, pastas, garantirPasta, salvarAtomicamente } = require("../src/services/arquivo.service");

async function checksum(file) {
    const hash = crypto.createHash("sha256");
    for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
    return hash.digest("hex");
}
async function executar() {
    for (const pasta of Object.values(pastas)) await garantirPasta(pasta);
    const fontes = [LEGADO, pastas.legado];
    let copiados = 0, previews = 0, falhas = 0;
    for (const fonte of fontes) {
        let entradas;
        try { entradas = await fsp.readdir(fonte, { withFileTypes: true }); }
        catch (error) { if (error.code === "ENOENT") continue; throw error; }
        for (const entrada of entradas) {
            const nome = entrada.name;
            if (!entrada.isFile() || !/^[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(nome)) continue;
            const origem = path.join(fonte, nome);
            const destino = path.join(pastas.legado, nome);
            const preview = path.join(pastas.legadoPreview, `${nome}.webp`);
            try {
                if (origem !== destino) {
                    try { await fsp.copyFile(origem, destino, fs.constants.COPYFILE_EXCL); copiados++; }
                    catch (error) { if (error.code !== "EEXIST") throw error; }
                    if ((await checksum(origem)) !== (await checksum(destino))) {
                        throw new Error(`Cópia divergente, verifique manualmente: ${nome}`);
                    }
                    await fsp.chmod(destino, 0o600);
                }
                try { await fsp.access(preview); }
                catch {
                    const imagem = await sharp(destino, { limitInputPixels: 50_000_000 })
                        .rotate().resize({ width: 2200, height: 2200, fit: "inside", withoutEnlargement: true })
                        .webp({ quality: 93, effort: 5 }).toBuffer();
                    await salvarAtomicamente(preview, imagem);
                    previews++;
                }
            } catch (error) {
                falhas++;
                console.error(`[MIGRAÇÃO] ${nome}: ${error.message}`);
            }
        }
    }
    console.log(`[MIGRAÇÃO] Originais copiados: ${copiados}; prévias WebP: ${previews}; falhas: ${falhas}. Originais não foram apagados.`);
    if (falhas) process.exitCode = 1;
}
executar().catch((error) => { console.error(error); process.exitCode = 1; });
