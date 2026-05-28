const express = require("express");

const { query, execute } = require("../../connection");
const authorize = require("../middlewares/authorize");
const { createHttpError, asyncHandler } = require("../utils/http");

const router = express.Router();

function mapVendaRow(row) {
  return {
    id: row.id,
    cliente_id: row.cliente_id,
    servico_id: row.servico_id,
    usuario_id: row.usuario_id,
    funcionario_id: row.usuario_id,
    valor: Number(row.valor || 0),
    status_pagamento: row.status_pagamento,
    data_venda: row.data_venda,
    data_vistoria: row.data_venda,
    data_vencimento: row.data_vencimento,
    data_pagamento: row.data_pagamento,
    placa_veiculo: row.placa_veiculo,
    nome_veiculo: row.nome_veiculo,
    veiculo: row.nome_veiculo,
    modelo_veiculo: row.modelo_veiculo,
    tipo_veiculo: row.tipo_veiculo || row.servico_tipo_veiculo || "",
    servico_nome: row.servico_nome || row.servico_tipo_servico || "",
    status: row.status_pagamento,
    observacao: row.observacoes,
    observacoes: row.observacoes,
    created_at: row.created_at,
    cliente: row.cliente_id
      ? {
          id: row.cliente_id,
          tipo_cliente: row.cliente_tipo_cliente,
          nome: row.cliente_nome,
          cpf: row.cliente_cpf,
          cnpj: row.cliente_cnpj,
          telefone: row.cliente_telefone,
          endereco: row.cliente_endereco,
          ativo: Boolean(row.cliente_ativo),
        }
      : null,
    servico: row.servico_id
      ? {
          id: row.servico_id,
          tipo_servico: row.servico_tipo_servico,
          tipo_veiculo: row.servico_tipo_veiculo,
          descricao: row.servico_descricao,
          valor_base: Number(row.servico_valor_base || 0),
          ativo: Boolean(row.servico_ativo),
        }
      : null,
    usuario: row.usuario_id
      ? {
          id: row.usuario_id,
          nome: row.usuario_nome,
          email: row.usuario_email,
          telefone: row.usuario_telefone,
          tipo_usuario: row.usuario_tipo_usuario,
          ativo: Boolean(row.usuario_ativo),
        }
      : null,
  };
}

function buildVendaListQuery(params = {}) {
  const conditions = [];
  const values = [];

  if (params.documento) {
    conditions.push("(c.cpf LIKE ? OR c.cnpj LIKE ?)");
    values.push(`%${params.documento}%`, `%${params.documento}%`);
  }

  if (params.nome_cliente) {
    conditions.push("c.nome LIKE ?");
    values.push(`%${params.nome_cliente}%`);
  }

  if (params.placa_veiculo) {
    conditions.push("v.placa_veiculo LIKE ?");
    values.push(`%${params.placa_veiculo}%`);
  }

  if (params.nome_veiculo) {
    conditions.push("v.nome_veiculo LIKE ?");
    values.push(`%${params.nome_veiculo}%`);
  }

  if (params.modelo_veiculo) {
    conditions.push("v.modelo_veiculo LIKE ?");
    values.push(`%${params.modelo_veiculo}%`);
  }

  if (params.status_pagamento) {
    conditions.push("v.status_pagamento = ?");
    values.push(params.status_pagamento);
  }

  return {
    where: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
    values,
  };
}

async function fetchVendas(params = {}) {
  const { where, values } = buildVendaListQuery(params);
  const rows = await query(
    `
      SELECT
        v.*,
        c.id AS cliente_id,
        c.tipo_cliente AS cliente_tipo_cliente,
        c.nome AS cliente_nome,
        c.cpf AS cliente_cpf,
        c.cnpj AS cliente_cnpj,
        c.telefone AS cliente_telefone,
        c.endereco AS cliente_endereco,
        c.ativo AS cliente_ativo,
        s.id AS servico_id,
        s.tipo_servico AS servico_tipo_servico,
        s.tipo_veiculo AS servico_tipo_veiculo,
        COALESCE(NULLIF(v.nome_veiculo, ''), NULLIF(v.modelo_veiculo, ''), s.tipo_veiculo) AS veiculo,
        s.tipo_veiculo AS tipo_veiculo,
        s.tipo_servico AS servico_nome,
        s.descricao AS servico_descricao,
        s.valor_base AS servico_valor_base,
        s.ativo AS servico_ativo,
        u.id AS usuario_id,
        u.nome AS usuario_nome,
        u.email AS usuario_email,
        u.telefone AS usuario_telefone,
        u.tipo_usuario AS usuario_tipo_usuario,
        u.ativo AS usuario_ativo
      FROM vendas v
      INNER JOIN clientes c ON c.id = v.cliente_id
      INNER JOIN servicos s ON s.id = v.servico_id
      INNER JOIN usuarios u ON u.id = v.usuario_id
      ${where}
      ORDER BY v.created_at DESC
    `,
    values
  );

  return rows.map(mapVendaRow);
}

router.get(
  "/dependencies",
  asyncHandler(async (request, response) => {
    const [clientes, servicos, usuarios] = await Promise.all([
      query("SELECT id, nome, tipo_cliente, cpf, cnpj, telefone, endereco, ativo, created_at FROM clientes WHERE ativo = 1 ORDER BY nome ASC"),
      query("SELECT id, tipo_servico, tipo_veiculo, descricao, valor_base, ativo, created_at FROM servicos WHERE ativo = 1 ORDER BY tipo_servico ASC"),
      query("SELECT id, nome, email, telefone, tipo_usuario, ativo, created_at FROM usuarios WHERE ativo = 1 ORDER BY nome ASC"),
    ]);

    response.json({
      success: true,
      data: { clientes, servicos, usuarios },
    });
  })
);

router.get(
  "/",
  asyncHandler(async (request, response) => {
    const items = await fetchVendas(request.query);
    response.json({ success: true, data: items });
  })
);

router.post(
  "/",
  asyncHandler(async (request, response) => {
    const clienteId = Number(request.body.cliente_id);
    const servicoId = Number(request.body.servico_id);
    const usuarioId = Number(request.body.usuario_id);

    const [cliente] = await query("SELECT id, ativo FROM clientes WHERE id = ? LIMIT 1", [clienteId]);
    const [servico] = await query("SELECT id, ativo FROM servicos WHERE id = ? LIMIT 1", [servicoId]);
    const [usuario] = await query("SELECT id, ativo FROM usuarios WHERE id = ? LIMIT 1", [usuarioId]);

    if (!cliente || !cliente.ativo) {
      throw createHttpError("Selecione um cliente ativo.", 400);
    }

    if (!servico || !servico.ativo) {
      throw createHttpError("Selecione um servico ativo.", 400);
    }

    if (!usuario || !usuario.ativo) {
      throw createHttpError("Selecione um usuario ativo.", 400);
    }

    const result = await execute(
      `
        INSERT INTO vendas (
          cliente_id, servico_id, usuario_id, valor, status_pagamento, data_venda,
          data_vencimento, data_pagamento, placa_veiculo, nome_veiculo, modelo_veiculo, observacoes
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        clienteId,
        servicoId,
        usuarioId,
        Number(request.body.valor || 0),
        request.body.status_pagamento || "pendente",
        request.body.data_venda,
        request.body.data_vencimento || request.body.data_venda,
        request.body.data_pagamento || null,
        request.body.placa_veiculo || "",
        request.body.nome_veiculo || "",
        request.body.modelo_veiculo || "",
        request.body.observacoes || "Sem observacoes.",
      ]
    );

    const items = await fetchVendas({});
    const created = items.find((item) => item.id === result.insertId);
    response.status(201).json({ success: true, data: created });
  })
);

router.get(
  "/:id",
  asyncHandler(async (request, response) => {
    const items = await fetchVendas({});
    const item = items.find((entry) => entry.id === Number(request.params.id));

    if (!item) {
      throw createHttpError("Venda nao encontrada.", 404);
    }

    response.json({ success: true, data: item });
  })
);

router.delete(
  "/:id",
  authorize("admin"),
  asyncHandler(async (request, response) => {
    const result = await execute("DELETE FROM vendas WHERE id = ?", [Number(request.params.id)]);

    if (!result.affectedRows) {
      throw createHttpError("Venda nao encontrada.", 404);
    }

    response.json({ success: true });
  })
);

module.exports = router;
