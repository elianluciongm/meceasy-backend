const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Pecas = sequelize.define(
    "Pecas",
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

        quantidade: {
            type: DataTypes.DECIMAL(12, 3),
            allowNull: false,
            defaultValue: 0,
        },
    },
    {
        tableName: "peca",
        timestamps: true,
        underscored: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
        paranoid: true,
        deletedAt: "deleted_at",
    }
);

module.exports = Pecas;