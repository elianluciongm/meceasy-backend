const sequelize = require("../config/database");

const Usuario = require("./Usuario");
const Cliente = require("./Cliente");
const Veiculo = require("./Veiculo");
const VeiculoCliente = require("./VeiculoCliente");
const OrdemServico = require("./OrdemServico");
const FotoVistoria = require("./FotoVistoria");
const Pecas = require("./Pecas");

// ==============================
// RELACIONAMENTO CLIENTE E VEÍCULO
// ==============================

Cliente.hasMany(VeiculoCliente, {
    foreignKey: "cliente_id",
    as: "veiculo_cliente",
});

VeiculoCliente.belongsTo(Cliente, {
    foreignKey: "cliente_id",
    as: "cliente",
});

Veiculo.hasMany(VeiculoCliente, {
    foreignKey: "veiculo_id",
    as: "veiculo_cliente",
});

VeiculoCliente.belongsTo(Veiculo, {
    foreignKey: "veiculo_id",
    as: "veiculo",
});

// ==============================
// RELACIONAMENTO ORDEM DE SERVIÇO
// ==============================

Cliente.hasMany(OrdemServico, {
    foreignKey: "cliente_id",
    as: "ordens_servico",
});

OrdemServico.belongsTo(Cliente, {
    foreignKey: "cliente_id",
    as: "cliente",
});

Veiculo.hasMany(OrdemServico, {
    foreignKey: "veiculo_id",
    as: "ordens_servico",
});

OrdemServico.belongsTo(Veiculo, {
    foreignKey: "veiculo_id",
    as: "veiculo",
});

Usuario.hasMany(OrdemServico, {
    foreignKey: "usuario_id",
    as: "ordens_servico",
});

OrdemServico.belongsTo(Usuario, {
    foreignKey: "usuario_id",
    as: "usuario",
});

// ==============================
// RELACIONAMENTO FOTO VISTORIA
// ==============================

OrdemServico.hasMany(FotoVistoria, {
    foreignKey: "ordem_servico_id",
    as: "fotos_vistoria",
});


FotoVistoria.belongsTo(OrdemServico, {
    foreignKey: "ordem_servico_id",
    as: "ordem_servico",
});

module.exports = {
    sequelize,
    Usuario,
    Cliente,
    Veiculo,
    VeiculoCliente,
    OrdemServico,
    FotoVistoria,
    Pecas,
};