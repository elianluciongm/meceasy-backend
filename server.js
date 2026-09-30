require("dotenv").config();

const http = require("http");
const app = require("./src/app");
const { sequelize } = require("./src/models");
const { inicializarSocket } = require("./src/socket");
const { verificarConfiguracaoEmail } = require("./src/services/email.service");

const PORT = process.env.PORT || 3000;
const httpServer = http.createServer(app);
inicializarSocket(httpServer);

async function iniciarServidor() {
  try {
    await sequelize.authenticate();

    console.log("Conexão com PostgreSQL realizada com sucesso!");

    await verificarConfiguracaoEmail();

    httpServer.listen(PORT, () => {
        console.log(`MecEasy API rodando em http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Erro ao conectar com o banco de dados:");
    console.error(error);
    process.exit(1);
  }
}

iniciarServidor();