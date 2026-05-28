const express = require("express");

const { query, execute } = require("../../connection");
const authorize = require("../middlewares/authorize");
const { createHttpError, asyncHandler } = require("../utils/http");

const router = express.Router();

function buildClienteFilters(params = {}) {
  const conditions = [];
  const values = [];

  if (params.nome) {
    conditions.push("nome LIKE ?");
    values.push(`%${params.nome}%`);
  }

  if (params.telefone) {
    conditions.push("telefone LIKE ?");
    values.push(`%${params.telefone}%`);
  }

  if (params.tipo_cliente) {
    conditions.push("tipo_cliente = ?");
    values.push(params.tipo_cliente);
  }

  if (params.ativo === "ativo" || params.ativo === "true") {
    conditions.push("ativo = 1");
  }

  if (params.ativo === "inativo" || params.ativo === "false") {
    conditions.push("ativo = 0");
  }

  return {
    where: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
    values,
  };
}

router.get(
  "/",
  asyncHandler(async (request, response) => {
    const { where, values } = buildClienteFilters(request.query);
    const rows = await query(
      `
        SELECT id, tipo_cliente, nome, cpf, cnpj, telefone, email, endereco, ativo, created_at
        FROM clientes
        ${where}
        ORDER BY created_at DESC
      `,
      values
    );
    response.json({ success: true, data: rows });
  })
);

router.post(
  "/",
  asyncHandler(async (request, response) => {
    const {
      tipo_cliente,
      nome,
      cpf = "",
      cnpj = "",
      telefone = "",
      email = "",
      endereco = "",
      ativo = true,
    } = request.body || {};

    if (!tipo_cliente || !nome) {
      throw createHttpError("Tipo de cliente e nome sao obrigatorios.", 400);
    }

    const result = await execute(
      `
        INSERT INTO clientes (tipo_cliente, nome, cpf, cnpj, telefone, email, endereco, ativo)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [tipo_cliente, nome, cpf, cnpj, telefone, email, endereco, ativo ? 1 : 0]
    );

    const rows = await query(
      "SELECT id, tipo_cliente, nome, cpf, cnpj, telefone, email, endereco, ativo, created_at FROM clientes WHERE id = ?",
      [result.insertId]
    );
    response.status(201).json({ success: true, data: rows[0] });
  })
);

router.get(
  "/:id",
  asyncHandler(async (request, response) => {
    const rows = await query(
      "SELECT id, tipo_cliente, nome, cpf, cnpj, telefone, email, endereco, ativo, created_at FROM clientes WHERE id = ? LIMIT 1",
      [Number(request.params.id)]
    );

    if (!rows.length) {
      throw createHttpError("Cliente nao encontrado.", 404);
    }

    response.json({ success: true, data: rows[0] });
  })
);

router.put(
  "/:id",
  authorize("admin"),
  asyncHandler(async (request, response) => {
    const id = Number(request.params.id);
    const currentRows = await query("SELECT * FROM clientes WHERE id = ? LIMIT 1", [id]);
    const current = currentRows[0];

    if (!current) {
      throw createHttpError("Cliente nao encontrado.", 404);
    }

    await execute(
      `
        UPDATE clientes
        SET tipo_cliente = ?, nome = ?, cpf = ?, cnpj = ?, telefone = ?, email = ?, endereco = ?, ativo = ?
        WHERE id = ?
      `,
      [
        request.body.tipo_cliente || current.tipo_cliente,
        request.body.nome || current.nome,
        request.body.cpf ?? current.cpf,
        request.body.cnpj ?? current.cnpj,
        request.body.telefone ?? current.telefone,
        request.body.email ?? current.email,
        request.body.endereco ?? current.endereco,
        request.body.ativo === undefined ? current.ativo : request.body.ativo ? 1 : 0,
        id,
      ]
    );

    const rows = await query(
      "SELECT id, tipo_cliente, nome, cpf, cnpj, telefone, email, endereco, ativo, created_at FROM clientes WHERE id = ? LIMIT 1",
      [id]
    );
    response.json({ success: true, data: rows[0] });
  })
);

router.patch(
  "/:id/status",
  authorize("admin"),
  asyncHandler(async (request, response) => {
    const id = Number(request.params.id);
    const rows = await query("SELECT id FROM clientes WHERE id = ? LIMIT 1", [id]);

    if (!rows.length) {
      throw createHttpError("Cliente nao encontrado.", 404);
    }

    await execute("UPDATE clientes SET ativo = ? WHERE id = ?", [request.body.ativo ? 1 : 0, id]);
    const updated = await query(
      "SELECT id, tipo_cliente, nome, cpf, cnpj, telefone, email, endereco, ativo, created_at FROM clientes WHERE id = ? LIMIT 1",
      [id]
    );
    response.json({ success: true, data: updated[0] });
  })
);

module.exports = router;
