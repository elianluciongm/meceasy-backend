const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const FotoVistoria = sequelize.define(
  "FotoVistoria",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },

    caminho_arquivo: {
      type: DataTypes.STRING,
      allowNull: false,
    },

    ordem_servico_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: "foto_vistoria",
  }
);

module.exports = FotoVistoria;