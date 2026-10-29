const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const { normalizarTimestampOs } = require("../services/datasOs.service");

const OrdemServico = sequelize.define(
    "OrdemServico",
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },

        cliente_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },

        veiculo_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },

        usuario_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },

        km_entrada: {
            type: DataTypes.INTEGER,
            allowNull: true,
            validate: { min: 0, max: 9999999 },
        },

        solicitado: {
            type: DataTypes.TEXT,
            allowNull: false,
        },

        observacoes: {
            type: DataTypes.TEXT,
            allowNull: true,
        },

        conclusao: {
            type: DataTypes.TEXT,
            allowNull: true,
        },

        status: {
            type: DataTypes.STRING(50),
            allowNull: false,
        },

        valor_total: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: true,
            defaultValue: 0.0,
        },

        orcamento_pdf: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },

        data_criacao: {
            type: DataTypes.DATE,
            allowNull: true,
            defaultValue: DataTypes.NOW,
            get() { return normalizarTimestampOs(this.getDataValue("data_criacao")); },
        },

        data_conclusao: {
            type: DataTypes.DATE,
            allowNull: true,
            get() { return normalizarTimestampOs(this.getDataValue("data_conclusao")); },
        },

        status_orcamento: {
            type: DataTypes.STRING(20),
            allowNull: false,
            defaultValue: "PENDENTE",
        },

        data_resposta_orcamento: {
            type: DataTypes.DATE,
            allowNull: true,
        },

        observacao_cliente: {
            type: DataTypes.TEXT,
            allowNull: true,
        },

        motivo_cancelamento: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
    },
    {
        tableName: "ordem_servico",
        timestamps: true,
        underscored: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
    },


);



module.exports = OrdemServico;