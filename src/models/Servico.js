const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Servico = sequelize.define(
    "Servico",
    {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true,
        },

        descricao: {
            type: DataTypes.TEXT,
            allowNull: false,
        },

        valor_base: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            defaultValue: 0.0,
        },

        tempo_estimado: {
            type: DataTypes.STRING(100),
            allowNull: true,
        },
    },
    {
        tableName: "servico",
        timestamps: true,
        underscored: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
    }
);

module.exports = Servico;