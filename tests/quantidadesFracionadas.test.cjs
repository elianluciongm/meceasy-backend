const { test } = require('node:test');
const assert = require('node:assert/strict');
const { quantidadeDecimal, arredondarQuantidade, mostrarQuantidade } = require('../src/services/quantidades');

test('quantidade decimal aceita vírgula e preserva 3,5 × 50 = 175', () => {
  const qtd = quantidadeDecimal('3,5');
  assert.equal(qtd, 3.5);
  assert.equal(Number((qtd * 50).toFixed(2)), 175);
  assert.equal(arredondarQuantidade(10 - qtd), 6.5);
});
test('quantidade aceita 0,125 e operações de estoque sem ruído de float', () => {
  assert.equal(quantidadeDecimal('0,125'), 0.125);
  assert.equal(arredondarQuantidade(0.3 - 0.1), 0.2);
  assert.equal(quantidadeDecimal('0', 'Estoque', true), 0);
});
test('rejeita quantidades inválidas, mais de 3 casas ou negativas', () => {
  for (const v of ['0', '-1', '3,5001', '3,5,2', 'abc', '', '1e3']) {
    assert.throws(() => quantidadeDecimal(v));
  }
});

test('formatação pt-BR trata NUMERIC devolvido como texto sem alterar subtotal ou saldo', () => {
  const quantidade = '3.500';
  assert.equal(mostrarQuantidade(quantidade), '3,5');
  assert.equal(mostrarQuantidade('0.125'), '0,125');
  assert.equal(mostrarQuantidade('2.000'), '2');
  assert.equal(mostrarQuantidade('3500.000'), '3.500');
  assert.equal(Number(quantidade) * 50, 175);
  assert.equal(arredondarQuantidade(10 - Number(quantidade)), 6.5);
});
