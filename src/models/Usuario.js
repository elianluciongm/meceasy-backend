const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Usuario = sequelize.define(
    "Usuario",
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

        usuario: {
            type: DataTypes.STRING(100),
            allowNull: false,
            unique: true,
        },

        senha: {
            type: DataTypes.STRING(255),
            allowNull: false,
        },

        perfil: {
            type: DataTypes.STRING(30),
            allowNull: false,
        },
    },
    {
        tableName: "usuario",
        timestamps: true,
        underscored: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
    }
);

module.exports = Usuario;