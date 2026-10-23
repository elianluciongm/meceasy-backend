const COMBUSTIVEIS = Object.freeze([
  'GASOLINA', 'ETANOL', 'FLEX', 'DIESEL', 'GNV',
  'ELETRICO', 'HIBRIDO', 'HIBRIDO_PLUG_IN', 'BIODIESEL', 'OUTRO',
]);

const digitos = (valor) => String(valor ?? '').replace(/\D/g, '');
const texto = (valor) => String(valor ?? '').trim();

function formatarDocumento(valor) {
  const d = digitos(valor);
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  return '';
}
function formatarTelefone(valor) {
  const d = digitos(valor);
  if (d.length === 10) return d.replace(/^(\d{2})(\d{4})(\d{4})$/, '($1) $2-$3');
  if (d.length === 11) return d.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
  return '';
}
function erroValidacao(mensagem) { const error = new Error(mensagem); error.status = 400; return error; }

function dadosCliente(entrada = {}, atual = null) {
  const nome = entrada.nome === undefined ? texto(atual?.nome) : texto(entrada.nome);
  const documento = formatarDocumento(entrada.cpf_cnpj === undefined ? atual?.cpf_cnpj : entrada.cpf_cnpj);
  const telefone = formatarTelefone(entrada.telefone === undefined ? atual?.telefone : entrada.telefone);
  const sem_email = entrada.sem_email === undefined
    ? (entrada.email === undefined ? Boolean(atual?.sem_email || !atual?.email) : !texto(entrada.email))
    : Boolean(entrada.sem_email);
  const email = sem_email ? null : texto(entrada.email === undefined ? atual?.email : entrada.email).toLowerCase() || null;
  const endereco = entrada.endereco === undefined ? (atual?.endereco || null) : texto(entrada.endereco) || null;
  if (!nome || nome.length > 150) throw erroValidacao('Informe o nome do cliente (até 150 caracteres).');
  if (!documento) throw erroValidacao('CPF deve ter 11 números ou CNPJ deve ter 14 números.');
  if (!telefone) throw erroValidacao('Telefone deve conter DDD e 10 ou 11 números.');
  if (email && (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw erroValidacao('Informe um e-mail válido ou marque Cliente sem e-mail.');
  if (endereco?.length > 255) throw erroValidacao('Endereço deve ter até 255 caracteres.');
  return { nome, cpf_cnpj: documento, telefone, sem_email, email, endereco };
}

function dadosVeiculo(entrada = {}, atual = null) {
  const placa = texto(entrada.placa === undefined ? atual?.placa : entrada.placa).replace(/[\s-]/g, '').toUpperCase();
  const marca = texto(entrada.marca === undefined ? atual?.marca : entrada.marca) || null;
  const modelo = texto(entrada.modelo === undefined ? atual?.modelo : entrada.modelo);
  const combustivel = texto(entrada.combustivel === undefined ? atual?.combustivel : entrada.combustivel).toUpperCase() || null;
  const observacoes = entrada.observacoes === undefined ? (atual?.observacoes || null) : texto(entrada.observacoes) || null;
  if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placa)) throw erroValidacao('Informe uma placa válida, por exemplo ABC1D23 ou ABC1234.');
  if (!modelo || modelo.length > 100) throw erroValidacao('Informe o modelo do veículo (até 100 caracteres).');
  if (marca?.length > 80) throw erroValidacao('Marca deve ter até 80 caracteres.');
  if (combustivel && !COMBUSTIVEIS.includes(combustivel)) throw erroValidacao('Tipo de combustível inválido.');
  return { placa, marca, modelo, combustivel, observacoes };
}

module.exports = { COMBUSTIVEIS, digitos, dadosCliente, dadosVeiculo, erroValidacao, formatarTelefone, formatarDocumento };
