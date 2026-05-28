const express = require("express");

const { query, execute } = require("../../connection");
const { createHttpError, asyncHandler } = require("../utils/http");

const router = express.Router();

function buildUserFilters(params = {}) {
  const conditions = [];
  const values = [];

  if (params.nome) {
    conditions.push("nome LIKE ?");
    values.push(`%${params.nome}%`);
  }

  if (params.email) {
    conditions.push("email LIKE ?");
    values.push(`%${params.email}%`);
  }

  if (params.telefone) {
    conditions.push("telefone LIKE ?");
    values.push(`%${params.telefone}%`);
  }

  if (params.tipo_usuario) {
    conditions.push("tipo_usuario = ?");
    values.push(params.tipo_usuario);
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
    const { where, values } = buildUserFilters(request.query);
    const rows = await query(
      `
        SELECT id, nome, email, telefone, tipo_usuario, ativo, created_at
        FROM usuarios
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
    const { nome, email, telefone = "", senha, tipo_usuario = "funcionario", ativo = true } = request.body || {};

    if (!nome || !email || !senha) {
      throw createHttpError("Nome, email e senha sao obrigatorios.", 400);
    }

    const existing = await query("SELECT id FROM usuarios WHERE email = ? LIMIT 1", [email]);
    if (existing.length) {
      throw createHttpError("Ja existe um usuario com esse email.", 409);
    }

    const result = await execute(
      `
        INSERT INTO usuarios (nome, email, telefone, senha, tipo_usuario, ativo)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      [nome, email, telefone, senha, tipo_usuario, ativo ? 1 : 0]
    );

    const rows = await query(
      "SELECT id, nome, email, telefone, tipo_usuario, ativo, created_at FROM usuarios WHERE id = ?",
      [result.insertId]
    );
    response.status(201).json({ success: true, data: rows[0] });
  })
);

router.get(
  "/:id",
  asyncHandler(async (request, response) => {
    const rows = await query(
      "SELECT id, nome, email, telefone, tipo_usuario, ativo, created_at FROM usuarios WHERE id = ? LIMIT 1",
      [Number(request.params.id)]
    );

    if (!rows.length) {
      throw createHttpError("Usuario nao encontrado.", 404);
    }

    response.json({ success: true, data: rows[0] });
  })
);

router.put(
  "/:id",
  asyncHandler(async (request, response) => {
    const id = Number(request.params.id);
    const currentRows = await query("SELECT * FROM usuarios WHERE id = ? LIMIT 1", [id]);
    const current = currentRows[0];

    if (!current) {
      throw createHttpError("Usuario nao encontrado.", 404);
    }

    const email = request.body.email || current.email;
    const duplicate = await query("SELECT id FROM usuarios WHERE email = ? AND id <> ? LIMIT 1", [email, id]);

    if (duplicate.length) {
      throw createHttpError("Ja existe um usuario com esse email.", 409);
    }

    const nextPassword = request.body.senha || current.senha;

    await execute(
      `
        UPDATE usuarios
        SET nome = ?, email = ?, telefone = ?, senha = ?, tipo_usuario = ?, ativo = ?
        WHERE id = ?
      `,
      [
        request.body.nome || current.nome,
        email,
        request.body.telefone ?? current.telefone,
        nextPassword,
        request.body.tipo_usuario || current.tipo_usuario,
        request.body.ativo === undefined ? current.ativo : request.body.ativo ? 1 : 0,
        id,
      ]
    );

    const rows = await query(
      "SELECT id, nome, email, telefone, tipo_usuario, ativo, created_at FROM usuarios WHERE id = ? LIMIT 1",
      [id]
    );
    response.json({ success: true, data: rows[0] });
  })
);

router.patch(
  "/:id/status",
  asyncHandler(async (request, response) => {
    const id = Number(request.params.id);
    const rows = await query("SELECT * FROM usuarios WHERE id = ? LIMIT 1", [id]);
    const user = rows[0];

    if (!user) {
      throw createHttpError("Usuario nao encontrado.", 404);
    }

    const nextStatus = request.body.ativo ? 1 : 0;

    if (!nextStatus && user.tipo_usuario === "admin") {
      const admins = await query(
        "SELECT COUNT(*) AS total FROM usuarios WHERE tipo_usuario = 'admin' AND ativo = 1 AND id <> ?",
        [id]
      );

      if (Number(admins[0]?.total || 0) === 0) {
        throw createHttpError("Nao e permitido inativar o ultimo admin ativo.", 409);
      }
    }

    await execute("UPDATE usuarios SET ativo = ? WHERE id = ?", [nextStatus, id]);
    const updated = await query(
      "SELECT id, nome, email, telefone, tipo_usuario, ativo, created_at FROM usuarios WHERE id = ? LIMIT 1",
      [id]
    );
    response.json({ success: true, data: updated[0] });
  })
);

module.exports = router;
