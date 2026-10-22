const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const raiz = path.resolve(__dirname, "../src");
const ler = (caminho) => fs.readFileSync(path.join(raiz, caminho), "utf8");

test("exclusão lógica na peça protege histórico por configuração paranoid", () => {
    const fonte = ler("models/Pecas.js");
    assert.match(fonte, /paranoid:\s*true/);
    assert.match(fonte, /deletedAt:\s*"deleted_at"/);
});

test("histórico continua identificando o nome da peça arquivada", () => {
    const fonte = ler("controllers/log.controller.js");
    assert.match(fonte, /model:\s*Pecas,\s*as:\s*"peca"[^}]*paranoid:\s*false/);
    assert.match(fonte, /peça removida do cadastro/);
});

test("migração protege chave estrangeira contra exclusão definitiva", () => {
    const sql = fs.readFileSync(path.resolve(__dirname, "../sql/2026-10-22-arquivamento-pecas.sql"), "utf8");
    assert.match(sql, /ADD COLUMN IF NOT EXISTS deleted_at/);
    assert.match(sql, /ON DELETE RESTRICT/);
});
