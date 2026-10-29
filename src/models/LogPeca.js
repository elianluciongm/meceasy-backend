const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const LogPeca = sequelize.define(
    "LogPeca",
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },
        peca_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        usuario_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
        ordem_servico_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
        tipo: {
            type: DataTypes.STRING(20),
            allowNull: false,
            validate: { isIn: [["ENTRADA", "SAIDA"]] },
        },
        quantidade: {
            type: DataTypes.DECIMAL(12, 3),
            allowNull: false,
            validate: { min: 0.001 },
        },
        data: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
        },
    },
    {
        tableName: "log_peca",
        timestamps: false,
    }
);

module.exports = LogPeca;
