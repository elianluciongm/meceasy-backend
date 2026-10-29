const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const PecaOS = sequelize.define(
    "PecaOS",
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
        peca_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
        },
        quantidade: {
            type: DataTypes.DECIMAL(12, 3),
            allowNull: false,
            validate: { min: 0.001 },
        },
        valor_unitario: {
            type: DataTypes.DECIMAL(10, 2),
            allowNull: false,
            defaultValue: 0,
            validate: { min: 0 },
        },
    },
    {
        tableName: "peca_os",
        timestamps: true,
        underscored: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
    }
);

module.exports = PecaOS;
