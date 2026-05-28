const express = require("express");

const { query, execute } = require("../../connection");
const { createHttpError, asyncHandler } = require("../utils/http");

const router = express.Router();

function buildDespesaFilters(params = {}) {
  const conditions = [];
  const values = [];

  if (params.descricao) {
    conditions.push("descricao LIKE ?");
    values.push(`%${params.descricao}%`);
  }

  if (params.categoria) {
    conditions.push("categoria LIKE ?");
    values.push(`%${params.categoria}%`);
  }

  if (params.data_inicio) {
    conditions.push("data_despesa >= ?");
    values.push(params.data_inicio);
  }

  if (params.data_fim) {
    conditions.push("data_despesa <= ?");
    values.push(params.data_fim);
  }

  if (params.valor_min) {
    conditions.push("valor >= ?");
    values.push(Number(params.valor_min));
  }

  if (params.valor_max) {
    conditions.push("valor <= ?");
    values.push(Number(params.valor_max));
  }

  return {
    where: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
    values,
  };
}

router.get(
  "/",
  asyncHandler(async (request, response) => {
    const { where, values } = buildDespesaFilters(request.query);
    const rows = await query(
      `
        SELECT id, descricao, categoria, valor, data_cadastro, data_despesa, observacoes, created_at
        FROM despesas
        ${where}
        ORDER BY data_despesa DESC, created_at DESC
      `,
      values
    );

    response.json({
      success: true,
      data: rows,
      meta: {
        total_valor: rows.reduce((sum, item) => sum + Number(item.valor || 0), 0),
        total_registros: rows.length,
      },
    });
  })
);

router.post(
  "/",
  asyncHandler(async (request, response) => {
    const { descricao = "", categoria, valor = 0, data_cadastro = null, data_despesa, observacoes = "" } = request.body || {};

    if (!categoria || !data_despesa) {
      throw createHttpError("Categoria e vencimento da despesa sao obrigatorios.", 400);
    }

    const result = await execute(
      `
        INSERT INTO despesas (descricao, categoria, valor, data_cadastro, data_despesa, observacoes)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      [descricao, categoria, Number(valor || 0), data_cadastro || null, data_despesa, observacoes]
    );

    const rows = await query(
      "SELECT id, descricao, categoria, valor, data_cadastro, data_despesa, observacoes, created_at FROM despesas WHERE id = ?",
      [result.insertId]
    );
    response.status(201).json({ success: true, data: rows[0] });
  })
);

router.get(
  "/:id",
  asyncHandler(async (request, response) => {
    const rows = await query(
      "SELECT id, descricao, categoria, valor, data_cadastro, data_despesa, observacoes, created_at FROM despesas WHERE id = ? LIMIT 1",
      [Number(request.params.id)]
    );

    if (!rows.length) {
      throw createHttpError("Despesa nao encontrada.", 404);
    }

    response.json({ success: true, data: rows[0] });
  })
);

router.put(
  "/:id",
  asyncHandler(async (request, response) => {
    const id = Number(request.params.id);
    const currentRows = await query("SELECT * FROM despesas WHERE id = ? LIMIT 1", [id]);
    const current = currentRows[0];

    if (!current) {
      throw createHttpError("Despesa nao encontrada.", 404);
    }

    await execute(
      `
        UPDATE despesas
        SET descricao = ?, categoria = ?, valor = ?, data_cadastro = ?, data_despesa = ?, observacoes = ?
        WHERE id = ?
      `,
      [
        request.body.descricao ?? current.descricao,
        request.body.categoria || current.categoria,
        Number(request.body.valor ?? current.valor),
        request.body.data_cadastro || current.data_cadastro || null,
        request.body.data_despesa || current.data_despesa,
        request.body.observacoes ?? current.observacoes,
        id,
      ]
    );

    const rows = await query(
      "SELECT id, descricao, categoria, valor, data_cadastro, data_despesa, observacoes, created_at FROM despesas WHERE id = ? LIMIT 1",
      [id]
    );
    response.json({ success: true, data: rows[0] });
  })
);

router.delete(
  "/:id",
  asyncHandler(async (request, response) => {
    const result = await execute("DELETE FROM despesas WHERE id = ?", [Number(request.params.id)]);

    if (!result.affectedRows) {
      throw createHttpError("Despesa nao encontrada.", 404);
    }

    response.json({ success: true });
  })
);

module.exports = router;
