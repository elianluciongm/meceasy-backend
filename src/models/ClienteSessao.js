const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ClienteSessao = sequelize.define("ClienteSessao", {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    cliente_id: { type: DataTypes.INTEGER, allowNull: false },
    token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    criado_em: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    revogado_em: { type: DataTypes.DATE, allowNull: true },
}, {
    tableName: "cliente_sessao",
    timestamps: false,
});

module.exports = ClienteSessao;
