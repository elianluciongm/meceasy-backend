const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const LogOS = sequelize.define(
    "LogOS",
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
        usuario_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
        },
        acao: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        data: {
            type: DataTypes.DATE,
            allowNull: false,
            defaultValue: DataTypes.NOW,
        },
    },
    {
        tableName: "log_os",
        timestamps: false,
    }
);

module.exports = LogOS;
