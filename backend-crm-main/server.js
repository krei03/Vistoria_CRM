require("dotenv").config();

const app = require("./app");
const { initializeDatabase, testConnection } = require("./connection");

const PORT = process.env.PORT || 3000;

app.get("/", (_request, response) => {
  response.send("API online");
});

async function startServer() {
  try {
    await testConnection();
    await initializeDatabase();

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Servidor do Sistema de Gestao de Vistoria rodando na porta ${PORT}.`);
    });
  } catch (error) {
    console.error("Falha ao iniciar o backend:", error?.message || error);
    console.error(error);
    process.exit(1);
  }
}

startServer();
