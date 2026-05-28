require("dotenv").config();

const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

const schemaPath = path.join(__dirname, "src", "database", "schema.sql");

function normalizeBool(value, fallback = false) {
  if (value === undefined) {
    return fallback;
  }

  return ["1", "true", "yes", "on"].includes(String(value).toLowerCase());
}

function buildSslConfig() {
  if (!isProductionEnvironment()) {
    return undefined;
  }

  return {
    rejectUnauthorized: false,
  };
}

function isProductionEnvironment() {
  return String(process.env.NODE_ENV || "").toLowerCase() === "production";
}

function isLocalHost(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return ["localhost", "127.0.0.1", "::1"].includes(normalized);
}

function requireProductionValue(value, envName) {
  if (String(value || "").trim()) {
    return value;
  }

  throw new Error(`Variavel de ambiente obrigatoria ausente em producao: ${envName}`);
}

function buildConnectionConfig() {
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    const host = url.hostname;
    const port = Number(url.port || process.env.DB_PORT || 3306);
    const user = decodeURIComponent(url.username);
    const password = decodeURIComponent(url.password);
    const database = url.pathname.replace(/^\//, "");

    if (isProductionEnvironment() && isLocalHost(host)) {
      throw new Error("DATABASE_URL invalida em producao: host local nao e permitido.");
    }

    return {
      host,
      port,
      user,
      password,
      database,
      ssl: buildSslConfig(),
      waitForConnections: true,
      connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
      queueLimit: 0,
      multipleStatements: true,
    };
  }

  const host = isProductionEnvironment()
    ? requireProductionValue(process.env.DB_HOST, "DB_HOST")
    : process.env.DB_HOST || "127.0.0.1";
  const user = isProductionEnvironment()
    ? requireProductionValue(process.env.DB_USER, "DB_USER")
    : process.env.DB_USER || "root";
  const password = isProductionEnvironment()
    ? requireProductionValue(process.env.DB_PASSWORD, "DB_PASSWORD")
    : process.env.DB_PASSWORD || "";
  const database = isProductionEnvironment()
    ? requireProductionValue(process.env.DB_NAME, "DB_NAME")
    : process.env.DB_NAME || "sistema_vistoria";
  const port = Number(process.env.DB_PORT || 3306);

  if (isProductionEnvironment() && isLocalHost(host)) {
    throw new Error("DB_HOST invalido em producao: host local nao e permitido.");
  }

  return {
    host,
    port,
    user,
    password,
    database,
    ssl: buildSslConfig(),
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
    queueLimit: 0,
    multipleStatements: true,
  };
}

const pool = mysql.createPool(buildConnectionConfig());

async function testConnection() {
  const connection = await pool.getConnection();
  await connection.ping();
  connection.release();
}

async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

async function execute(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return result;
}

async function initializeDatabase() {
  const schemaSql = fs.readFileSync(schemaPath, "utf8");
  await pool.query(schemaSql);

  if (!normalizeBool(process.env.SEED_DEFAULT_USERS, true)) {
    return;
  }

  const users = await query("SELECT COUNT(*) AS total FROM usuarios");
  if (Number(users[0]?.total || 0) > 0) {
    return;
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const adminName = process.env.SEED_ADMIN_NAME || "Administrador";
  const funcionarioEmail = process.env.SEED_FUNC_EMAIL;
  const funcionarioPassword = process.env.SEED_FUNC_PASSWORD;
  const funcionarioName = process.env.SEED_FUNC_NAME || "Funcionario";

  if (adminEmail && adminPassword) {
    await execute(
      `
        INSERT INTO usuarios (nome, email, telefone, senha, tipo_usuario, ativo)
        VALUES (?, ?, ?, ?, 'admin', 1)
      `,
      [adminName, adminEmail, process.env.SEED_ADMIN_PHONE || "", adminPassword]
    );
  }

  if (funcionarioEmail && funcionarioPassword) {
    await execute(
      `
        INSERT INTO usuarios (nome, email, telefone, senha, tipo_usuario, ativo)
        VALUES (?, ?, ?, ?, 'funcionario', 1)
      `,
      [funcionarioName, funcionarioEmail, process.env.SEED_FUNC_PHONE || "", funcionarioPassword]
    );
  }
}

module.exports = {
  pool,
  query,
  execute,
  testConnection,
  initializeDatabase,
};
