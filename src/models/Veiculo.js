const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Veiculo = sequelize.define(
    "Veiculo",
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },

        placa: {
            type: DataTypes.STRING(10),
            allowNull: false,
            unique: true,
        },

        modelo: {
            type: DataTypes.STRING(100),
            allowNull: false,
        },

        marca: { type: DataTypes.STRING(80), allowNull: true },
        combustivel: { type: DataTypes.STRING(30), allowNull: true },

        observacoes: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
    },
    {
        tableName: "veiculo",
        timestamps: true,
        underscored: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
    }
);

module.exports = Veiculo;