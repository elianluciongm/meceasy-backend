const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ClientePushSubscription = sequelize.define(
    "ClientePushSubscription",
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
        endpoint: {
            type: DataTypes.TEXT,
            allowNull: false,
            unique: true,
        },
        p256dh: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        auth: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        user_agent: {
            type: DataTypes.TEXT,
            allowNull: true,
        },
    },
    {
        tableName: "cliente_push_subscription",
        timestamps: true,
        underscored: true,
        createdAt: "created_at",
        updatedAt: "updated_at",
    }
);

module.exports = ClientePushSubscription;
