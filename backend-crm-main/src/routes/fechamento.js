const express = require("express");

const { query } = require("../../connection");
const { asyncHandler } = require("../utils/http");

const router = express.Router();

function normalizeMonthFilter(value) {
  const normalized = String(value || "").trim();
  return /^\d{4}-\d{2}$/.test(normalized) ? normalized : "";
}

function normalizeVehicleType(value) {
  return String(value || "").trim().toLowerCase();
}

function formatCurrencyNumber(value) {
  return Number(value || 0);
}

function buildFechamentoWhere(queryParams = {}) {
  const conditions = [];
  const values = [];

  const mes = normalizeMonthFilter(queryParams.mes);
  const mesInicio = normalizeMonthFilter(queryParams.mes_inicio) || mes;
  const mesFim = normalizeMonthFilter(queryParams.mes_fim) || mesInicio;

  if (mesInicio) {
    conditions.push("DATE_FORMAT(v.data_venda, '%Y-%m') >= ?");
    values.push(mesInicio);
  }

  if (mesFim) {
    conditions.push("DATE_FORMAT(v.data_venda, '%Y-%m') <= ?");
    values.push(mesFim);
  }

  if (queryParams.cliente_id) {
    conditions.push("v.cliente_id = ?");
    values.push(Number(queryParams.cliente_id));
  }

  return {
    where: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
    values,
  };
}

async function fetchFechamentoRows(queryParams = {}) {
  const { where, values } = buildFechamentoWhere(queryParams);

  return query(
    `
      SELECT
        v.id,
        v.cliente_id,
        v.usuario_id AS funcionario_id,
        v.data_venda AS data_vistoria,
        COALESCE(NULLIF(v.nome_veiculo, ''), NULLIF(v.modelo_veiculo, ''), 'Nao informado') AS veiculo,
        v.placa_veiculo AS placa,
        COALESCE(NULLIF(s.tipo_veiculo, ''), 'nao informado') AS tipo_veiculo,
        s.tipo_servico AS servico,
        v.valor,
        v.status_pagamento AS status,
        v.observacoes AS observacao,
        c.nome AS cliente_nome,
        c.tipo_cliente,
        c.cpf,
        c.cnpj,
        u.nome AS funcionario_nome
      FROM vendas v
      INNER JOIN clientes c ON c.id = v.cliente_id
      INNER JOIN servicos s ON s.id = v.servico_id
      INNER JOIN usuarios u ON u.id = v.usuario_id
      ${where}
      ORDER BY v.data_venda DESC, c.nome ASC, v.id DESC
    `,
    values
  );
}

function buildResumo(rows = []) {
  return rows.reduce(
    (accumulator, row) => {
      const tipo = normalizeVehicleType(row.tipo_veiculo);
      accumulator.total_vistorias += 1;
      accumulator.total_faturado += formatCurrencyNumber(row.valor);

      if (tipo === "carro") {
        accumulator.quantidade_carros += 1;
      } else if (tipo === "moto") {
        accumulator.quantidade_motos += 1;
      } else if (tipo === "caminhao") {
        accumulator.quantidade_caminhoes += 1;
      }

      return accumulator;
    },
    {
      total_vistorias: 0,
      total_faturado: 0,
      quantidade_carros: 0,
      quantidade_motos: 0,
      quantidade_caminhoes: 0,
    }
  );
}

function buildAppliedFilters(queryParams = {}, availableClientes = []) {
  const selectedClient = availableClientes.find((item) => String(item.id) === String(queryParams.cliente_id || ""));
  const mes = normalizeMonthFilter(queryParams.mes);
  const mesInicio = normalizeMonthFilter(queryParams.mes_inicio) || mes;
  const mesFim = normalizeMonthFilter(queryParams.mes_fim) || mesInicio;

  return {
    mes: normalizeMonthFilter(queryParams.mes),
    mes_inicio: mesInicio,
    mes_fim: mesFim,
    cliente_id: queryParams.cliente_id ? Number(queryParams.cliente_id) : null,
    cliente_nome: selectedClient?.nome || "",
  };
}

router.get(
  "/filtros",
  asyncHandler(async (_request, response) => {
    const [clientesRows, mesesRows] = await Promise.all([
      query(
        `
          SELECT id, nome
          FROM clientes
          WHERE ativo = 1
          ORDER BY nome ASC
        `
      ),
      query(
        `
          SELECT DISTINCT DATE_FORMAT(data_venda, '%Y-%m') AS mes
          FROM vendas
          ORDER BY mes DESC
        `
      ),
    ]);

    response.json({
      success: true,
      data: {
        clientes: clientesRows,
        meses: mesesRows.map((item) => item.mes).filter(Boolean),
      },
    });
  })
);

router.get(
  "/",
  asyncHandler(async (request, response) => {
    const [rows, clientesRows] = await Promise.all([
      fetchFechamentoRows(request.query),
      query("SELECT id, nome FROM clientes WHERE ativo = 1 ORDER BY nome ASC"),
    ]);

    const detalhamento = rows.map((row) => ({
      id: row.id,
      cliente_id: row.cliente_id,
      funcionario_id: row.funcionario_id,
      data_vistoria: row.data_vistoria,
      cliente: row.cliente_nome,
      placa: row.placa,
      veiculo: row.veiculo,
      tipo_veiculo: row.tipo_veiculo,
      servico: row.servico,
      valor: formatCurrencyNumber(row.valor),
      funcionario: row.funcionario_nome,
      status: row.status,
      observacao: row.observacao || "",
      documento: row.tipo_cliente === "juridica" ? row.cnpj || "" : row.cpf || "",
    }));

    const resumo = buildResumo(detalhamento);

    response.json({
      success: true,
      data: {
        filtros_aplicados: buildAppliedFilters(request.query, clientesRows),
        resumo,
        total_geral: resumo.total_faturado,
        detalhamento,
      },
    });
  })
);

module.exports = router;
