const express = require("express");
const cors = require("cors");

const authRoutes = require("./src/routes/auth");
const usuariosRoutes = require("./src/routes/usuarios");
const clientesRoutes = require("./src/routes/clientes");
const servicosRoutes = require("./src/routes/servicos");
const vendasRoutes = require("./src/routes/vendas");
const despesasRoutes = require("./src/routes/despesas");
const dashboardRoutes = require("./src/routes/dashboard");
const fechamentoRoutes = require("./src/routes/fechamento");
const errorHandler = require("./src/middlewares/errorHandler");
const authenticate = require("./src/middlewares/authenticate");
const authorize = require("./src/middlewares/authorize");

const app = express();

function buildAllowedOrigins() {
  const configuredOrigins = [
    process.env.FRONTEND_URL,
    ...(process.env.FRONTEND_PREVIEW_URLS || "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  ];

  if (process.env.NODE_ENV !== "production") {
    configuredOrigins.push(
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:5500",
      "http://127.0.0.1:5500",
      "http://localhost:3000",
      "http://127.0.0.1:3000"
    );
  }

  return [...new Set(configuredOrigins.filter(Boolean))];
}

const allowedOrigins = buildAllowedOrigins();

const corsOptions = {
  origin(origin, callback) {
    if (!origin) {
      callback(null, true);
      return;
    }

    if (!allowedOrigins.length || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

app.use(express.json());

app.get("/health", (request, response) => {
  response.json({
    success: true,
    message: "API do Sistema de Gestao de Vistoria online.",
    environment: process.env.NODE_ENV || "development",
  });
});

app.use("/auth", authRoutes);
app.use("/usuarios", authenticate, authorize("admin"), usuariosRoutes);
app.use("/clientes", authenticate, clientesRoutes);
app.use("/servicos", authenticate, authorize("admin"), servicosRoutes);
app.use("/vendas", authenticate, vendasRoutes);
app.use("/despesas", authenticate, authorize("admin"), despesasRoutes);
app.use("/dashboard", authenticate, authorize("admin"), dashboardRoutes);
app.use("/fechamento-mensal", authenticate, authorize("admin"), fechamentoRoutes);

app.use((request, response) => {
  response.status(404).json({
    success: false,
    message: "Rota nao encontrada.",
  });
});

app.use(errorHandler);

module.exports = app;
