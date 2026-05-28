const express = require("express");

const { query, execute } = require("../../connection");
const { createHttpError, asyncHandler } = require("../utils/http");

const router = express.Router();

function buildServicoFilters(params = {}) {
  const conditions = [];
  const values = [];

  if (params.tipo_servico) {
    conditions.push("tipo_servico = ?");
    values.push(params.tipo_servico);
  }

  if (params.tipo_veiculo) {
    conditions.push("tipo_veiculo = ?");
    values.push(params.tipo_veiculo);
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
    const { where, values } = buildServicoFilters(request.query);
    const rows = await query(
      `
        SELECT id, tipo_servico, tipo_veiculo, descricao, valor_base, ativo, created_at
        FROM servicos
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
    const { tipo_servico, tipo_veiculo = "carro", descricao = "", valor_base = 0, ativo = true } = request.body || {};

    if (!tipo_servico) {
      throw createHttpError("Tipo de servico e obrigatorio.", 400);
    }

    const result = await execute(
      `
        INSERT INTO servicos (tipo_servico, tipo_veiculo, descricao, valor_base, ativo)
        VALUES (?, ?, ?, ?, ?)
      `,
      [tipo_servico, tipo_veiculo, descricao, Number(valor_base || 0), ativo ? 1 : 0]
    );

    const rows = await query(
      "SELECT id, tipo_servico, tipo_veiculo, descricao, valor_base, ativo, created_at FROM servicos WHERE id = ?",
      [result.insertId]
    );
    response.status(201).json({ success: true, data: rows[0] });
  })
);

router.get(
  "/:id",
  asyncHandler(async (request, response) => {
    const rows = await query(
      "SELECT id, tipo_servico, tipo_veiculo, descricao, valor_base, ativo, created_at FROM servicos WHERE id = ? LIMIT 1",
      [Number(request.params.id)]
    );

    if (!rows.length) {
      throw createHttpError("Servico nao encontrado.", 404);
    }

    response.json({ success: true, data: rows[0] });
  })
);

router.put(
  "/:id",
  asyncHandler(async (request, response) => {
    const id = Number(request.params.id);
    const currentRows = await query("SELECT * FROM servicos WHERE id = ? LIMIT 1", [id]);
    const current = currentRows[0];

    if (!current) {
      throw createHttpError("Servico nao encontrado.", 404);
    }

    await execute(
      `
        UPDATE servicos
        SET tipo_servico = ?, tipo_veiculo = ?, descricao = ?, valor_base = ?, ativo = ?
        WHERE id = ?
      `,
      [
        request.body.tipo_servico || current.tipo_servico,
        request.body.tipo_veiculo || current.tipo_veiculo,
        request.body.descricao ?? current.descricao,
        Number(request.body.valor_base ?? current.valor_base),
        request.body.ativo === undefined ? current.ativo : request.body.ativo ? 1 : 0,
        id,
      ]
    );

    const rows = await query(
      "SELECT id, tipo_servico, tipo_veiculo, descricao, valor_base, ativo, created_at FROM servicos WHERE id = ? LIMIT 1",
      [id]
    );
    response.json({ success: true, data: rows[0] });
  })
);

router.patch(
  "/:id/status",
  asyncHandler(async (request, response) => {
    const id = Number(request.params.id);
    const rows = await query("SELECT id FROM servicos WHERE id = ? LIMIT 1", [id]);

    if (!rows.length) {
      throw createHttpError("Servico nao encontrado.", 404);
    }

    await execute("UPDATE servicos SET ativo = ? WHERE id = ?", [request.body.ativo ? 1 : 0, id]);
    const updated = await query(
      "SELECT id, tipo_servico, tipo_veiculo, descricao, valor_base, ativo, created_at FROM servicos WHERE id = ? LIMIT 1",
      [id]
    );
    response.json({ success: true, data: updated[0] });
  })
);

module.exports = router;
