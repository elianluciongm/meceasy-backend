const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const VeiculoCliente = sequelize.define(
    "VeiculoCliente",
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

        data_inicio: {
            type: DataTypes.DATEONLY,
            allowNull: false,
        },

        data_fim: {
            type: DataTypes.DATEONLY,
            allowNull: true,
        },
    },
    {
        tableName: "veiculo_cliente",
        timestamps: true,
        underscored: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
    }
);

module.exports = VeiculoCliente;