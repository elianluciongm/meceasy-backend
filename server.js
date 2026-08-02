require("dotenv").config();

const app = require("./src/app");
const { sequelize } = require("./src/models");

const PORT = process.env.PORT || 3000;

async function iniciarServidor() {
  try {
    await sequelize.authenticate();

    console.log("Conexão com PostgreSQL realizada com sucesso!");

    app.listen(PORT, () => {
      console.log(`MecEasy API rodando em http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Erro ao conectar com o banco de dados:");
    console.error(error);
    process.exit(1);
  }
}

iniciarServidor();