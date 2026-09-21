const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ServicoOS = sequelize.define(
    "ServicoOS",
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        ordem_servico_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        servico_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        valor_servico: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            defaultValue: 0,
            validate: { min: 0 },
        },
    },
    {
        tableName: "servico_os",
        timestamps: true,
        underscored: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
    }
);

module.exports = ServicoOS;
