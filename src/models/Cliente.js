const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Cliente = sequelize.define(
    "Cliente",
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },

        nome: {
            type: DataTypes.STRING(150),
            allowNull: false,
        },

        cpf_cnpj: {
            type: DataTypes.STRING(18),
            allowNull: false,
            unique: true,
        },

        email: {
            type: DataTypes.STRING(150),
            allowNull: true,
            unique: true,
        },

        sem_email: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: false,
        },

        endereco: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },

        telefone: {
            type: DataTypes.STRING(20),
            allowNull: false,
        },

        codigo_verificacao_hash: {
            type: DataTypes.STRING(255),
            allowNull: true,
        },

        codigo_verificacao_expira_em: {
            type: DataTypes.DATE,
            allowNull: true,
        },

        codigo_verificacao_tentativas: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        },

        codigo_verificacao_enviado_em: {
            type: DataTypes.DATE,
            allowNull: true,
        },
    },
    {
        tableName: "cliente",
        timestamps: true,
        underscored: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
    }
);

module.exports = Cliente;