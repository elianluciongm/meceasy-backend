const sequelize = require("../config/database");

const Usuario = require("./Usuario");
const Cliente = require("./Cliente");
const Veiculo = require("./Veiculo");
const VeiculoCliente = require("./VeiculoCliente");
const OrdemServico = require("./OrdemServico");
const FotoVistoria = require("./FotoVistoria");
const Pecas = require("./Pecas");
const Servico = require("./Servico");
const PecaOS = require("./PecaOS");
const ServicoOS = require("./ServicoOS");
const LogOS = require("./LogOS");
const LogPeca = require("./LogPeca");
const ClientePushSubscription = require("./ClientePushSubscription");
const ClienteSessao = require("./ClienteSessao");

// Cliente <-> Veículo (histórico de posse)
Cliente.hasMany(VeiculoCliente, { foreignKey: "cliente_id", as: "veiculo_cliente" });
VeiculoCliente.belongsTo(Cliente, { foreignKey: "cliente_id", as: "cliente" });
Veiculo.hasMany(VeiculoCliente, { foreignKey: "veiculo_id", as: "veiculo_cliente" });
VeiculoCliente.belongsTo(Veiculo, { foreignKey: "veiculo_id", as: "veiculo" });

// Sessões persistentes individuais e revogáveis por dispositivo.
Cliente.hasMany(ClienteSessao, { foreignKey: "cliente_id", as: "sessoes", onDelete: "CASCADE" });
ClienteSessao.belongsTo(Cliente, { foreignKey: "cliente_id", as: "cliente" });

// Push notifications do cliente
Cliente.hasMany(ClientePushSubscription, {
    foreignKey: "cliente_id",
    as: "push_subscriptions",
    onDelete: "CASCADE",
});
ClientePushSubscription.belongsTo(Cliente, {
    foreignKey: "cliente_id",
    as: "cliente",
});

// Ordem de serviço
Cliente.hasMany(OrdemServico, { foreignKey: "cliente_id", as: "ordens_servico" });
OrdemServico.belongsTo(Cliente, { foreignKey: "cliente_id", as: "cliente" });
Veiculo.hasMany(OrdemServico, { foreignKey: "veiculo_id", as: "ordens_servico" });
OrdemServico.belongsTo(Veiculo, { foreignKey: "veiculo_id", as: "veiculo" });
Usuario.hasMany(OrdemServico, { foreignKey: "usuario_id", as: "ordens_servico" });
OrdemServico.belongsTo(Usuario, { foreignKey: "usuario_id", as: "usuario" });

// Vistoria
OrdemServico.hasMany(FotoVistoria, { foreignKey: "ordem_servico_id", as: "fotos_vistoria" });
FotoVistoria.belongsTo(OrdemServico, { foreignKey: "ordem_servico_id", as: "ordem_servico" });

// Peças da OS
OrdemServico.hasMany(PecaOS, { foreignKey: "ordem_servico_id", as: "pecas_os", onDelete: "CASCADE" });
PecaOS.belongsTo(OrdemServico, { foreignKey: "ordem_servico_id", as: "ordem_servico" });
Pecas.hasMany(PecaOS, { foreignKey: "peca_id", as: "itens_os" });
PecaOS.belongsTo(Pecas, { foreignKey: "peca_id", as: "peca" });

// Serviços da OS
OrdemServico.hasMany(ServicoOS, { foreignKey: "ordem_servico_id", as: "servicos_os", onDelete: "CASCADE" });
ServicoOS.belongsTo(OrdemServico, { foreignKey: "ordem_servico_id", as: "ordem_servico" });
Servico.hasMany(ServicoOS, { foreignKey: "servico_id", as: "itens_os" });
ServicoOS.belongsTo(Servico, { foreignKey: "servico_id", as: "servico" });

// Logs da OS
OrdemServico.hasMany(LogOS, { foreignKey: "ordem_servico_id", as: "logs", onDelete: "CASCADE" });
LogOS.belongsTo(OrdemServico, { foreignKey: "ordem_servico_id", as: "ordem_servico" });
Usuario.hasMany(LogOS, { foreignKey: "usuario_id", as: "logs_os" });
LogOS.belongsTo(Usuario, { foreignKey: "usuario_id", as: "usuario" });

// Movimentações de peças
Pecas.hasMany(LogPeca, { foreignKey: "peca_id", as: "movimentacoes" });
LogPeca.belongsTo(Pecas, { foreignKey: "peca_id", as: "peca" });
Usuario.hasMany(LogPeca, { foreignKey: "usuario_id", as: "movimentacoes_peca" });
LogPeca.belongsTo(Usuario, { foreignKey: "usuario_id", as: "usuario" });
OrdemServico.hasMany(LogPeca, { foreignKey: "ordem_servico_id", as: "movimentacoes_peca" });
LogPeca.belongsTo(OrdemServico, { foreignKey: "ordem_servico_id", as: "ordem_servico" });

module.exports = {
    sequelize,
    Usuario,
    Cliente,
    Veiculo,
    VeiculoCliente,
    OrdemServico,
    FotoVistoria,
    Pecas,
    Servico,
    PecaOS,
    ServicoOS,
    LogOS,
    LogPeca,
    ClientePushSubscription,
    ClienteSessao,
};
