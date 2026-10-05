const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "meceasy-test-storage-"));
process.env.MECEASY_STORAGE_DIR = root;
process.env.JWT_SECRET = "segredo-de-testes-com-no-minimo-32-caracteres-2026";
const storage = require("../src/services/arquivo.service");

const sharp = require("sharp");
test("storage fica fora do src e rejeita path traversal em arquivos históricos", () => {
    assert.equal(storage.RAIZ, root);
    assert.equal(storage.resolverFoto("/uploads/vistorias/../../.env"), null);
    assert.equal(storage.resolverFoto("vistorias/visualizacao/../../.env"), null);
    assert.equal(storage.resolverFoto("file:///etc/passwd"), null);
    assert.equal(storage.resolverFoto("/uploads/vistorias/123.png?forjado=1"), null);
    assert.equal(storage.caminhoPdf(0, 123), null);
    assert.equal(storage.caminhoPdf(3, "123/../etc"), null);
});

test("foto: conserva original byte a byte e cria preview WebP leve sem metadados", async () => {
    const original = await sharp({ create: { width: 2700, height: 1900, channels: 3, background: "#deddcb" } })
        .jpeg({ quality: 95 }).toBuffer();
    const foto = await storage.salvarFotoVistoria(original, "image/jpeg");
    assert.match(foto.caminho, /^vistorias\/visualizacao\/[a-f0-9]{32}\.webp$/);
    assert.deepEqual(await fsp.readFile(foto.original), original);
    const optimized = await fsp.readFile(foto.preview);
    const info = await sharp(optimized).metadata();
    assert.equal(info.format, "webp");
    assert.ok(Math.max(info.width, info.height) <= 2200);
    assert.equal(info.exif, undefined);
    assert.deepEqual(storage.resolverFoto(foto.caminho), { arquivo: foto.preview, tipo: "image/webp" });
    assert.equal(fs.statSync(foto.original).mode & 0o777, 0o600);
});

test("não persiste imagem com tipo incompatível ou conteúdo inválido", async () => {
    await assert.rejects(storage.salvarFotoVistoria(Buffer.from("texto"), "image/jpeg"), /não pôde ser processada/);
    const imagem = await sharp({ create: { width: 10, height: 10, channels: 3, background: "white" } }).png().toBuffer();
    await assert.rejects(storage.salvarFotoVistoria(imagem, "image/svg+xml"), /Formato de imagem/);
    await assert.rejects(storage.salvarFotoVistoria(Buffer.alloc(15 * 1024 * 1024 + 1), "image/jpeg"), /15 MB/);
});

test("arquivo legado é encontrado na pasta privada, inclusive no formato original quando não há preview", async () => {
    await storage.garantirPasta(storage.pastas.legado);
    const nome = "12345-678.jpg";
    const legado = path.join(storage.pastas.legado, nome);
    await fsp.writeFile(legado, Buffer.from("teste"), { mode: 0o600 });
    assert.deepEqual(storage.resolverFoto(`/uploads/vistorias/${nome}`), { arquivo: legado, tipo: "image/jpeg" });
    const preview = path.join(storage.pastas.legadoPreview, `${nome}.webp`);
    await storage.salvarAtomicamente(preview, Buffer.from("webp"));
    assert.deepEqual(storage.resolverFoto(`/uploads/vistorias/${nome}`), { arquivo: preview, tipo: "image/webp" });
});

test("links de foto/PDF têm público específico, são vinculados ao ID e podem expirar", (t) => {
    let access;
    try { access = require("../src/services/acessoArquivos.service"); }
    catch (error) { if (error.code === "MODULE_NOT_FOUND") return t.skip("jsonwebtoken será instalado no npm ci do deploy"); throw error; }
    const jwt = require("jsonwebtoken");
    const foto = access.tokenFoto(7);
    assert.equal(access.verificarFoto(7, foto), true);
    assert.equal(access.verificarFoto(8, foto), false);
    assert.throws(() => access.verificarPdf(foto));
    const pdf = access.tokenPdf(9, "1780000000000");
    assert.deepEqual(access.verificarPdf(pdf).ordemId, 9);
    assert.throws(() => access.verificarFoto(9, pdf));
    const vencido = jwt.sign({ finalidade: "PDF_OS", ordemId: 9, versao: "1780000000000", exp: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET, { issuer: "meceasy", audience: "pdf-compartilhado" });
    assert.throws(() => access.verificarPdf(vencido), /expired/);
});
