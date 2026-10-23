const { test } = require('node:test');
const assert = require('node:assert/strict');
const { dadosCliente, dadosVeiculo } = require('../src/services/cadastroDados');

test('CPF e CNPJ digitados sem máscara são salvos formatados', () => {
  assert.equal(dadosCliente({ nome:'Ana', cpf_cnpj:'12345678901', telefone:'49999998888', sem_email:true }).cpf_cnpj, '123.456.789-01');
  assert.equal(dadosCliente({ nome:'Empresa', cpf_cnpj:'12345678000190', telefone:'4933334444', email:'contato@empresa.com' }).cpf_cnpj, '12.345.678/0001-90');
});
test('telefone fixo/celular e e-mail opcional', () => {
  const semEmail = dadosCliente({nome:'Ana', cpf_cnpj:'12345678901', telefone:'4933334444', sem_email:true});
  assert.equal(semEmail.telefone, '(49) 3333-4444');
  assert.equal(semEmail.email, null);
  assert.equal(semEmail.sem_email, true);
  const comEmail = dadosCliente({nome:'Ana', cpf_cnpj:'12345678901', telefone:'49999998888', email:' ANA@EXEMPLO.COM ', endereco:'Rua A, 5'});
  assert.equal(comEmail.telefone, '(49) 99999-8888');
  assert.equal(comEmail.email, 'ana@exemplo.com');
  assert.equal(comEmail.endereco, 'Rua A, 5');
});
test('novos campos do veículo preservam modelo legado', () => {
  const antigo = { placa:'GXT4434', modelo:'Fiat Palio 1.4', observacoes:'revisar' };
  const editado = dadosVeiculo({ marca:'Fiat', combustivel:'FLEX' }, antigo);
  assert.equal(editado.modelo, 'Fiat Palio 1.4');
  assert.equal(editado.marca, 'Fiat');
  assert.equal(editado.combustivel, 'FLEX');
});
test('valida documento, telefone, placa e combustível', () => {
  assert.throws(() => dadosCliente({nome:'A', cpf_cnpj:'123', telefone:'49999998888'}), /CPF/);
  assert.throws(() => dadosCliente({nome:'A', cpf_cnpj:'12345678901', telefone:'123'}), /Telefone/);
  assert.throws(() => dadosVeiculo({placa:'ABCDE', modelo:'Corsa'}), /placa/);
  assert.throws(() => dadosVeiculo({placa:'ABC1D23', modelo:'Corsa', combustivel:'INEXISTENTE'}), /combustível/);
});
