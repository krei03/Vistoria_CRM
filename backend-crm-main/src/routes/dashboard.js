const express = require("express");

const { query } = require("../../connection");
const { asyncHandler } = require("../utils/http");

const router = express.Router();

function normalizeDate(value) {
  return value ? String(value).slice(0, 10) : "";
}

function isWithinDateRange(value, start, end) {
  if (!value) {
    return false;
  }

  const normalized = normalizeDate(value);

  if (start && normalized < start) {
    return false;
  }

  if (end && normalized > end) {
    return false;
  }

  return true;
}

async function fetchSalesForDashboard() {
  const rows = await query(
    `
      SELECT
        v.*,
        c.tipo_cliente AS cliente_tipo_cliente,
        s.tipo_servico AS servico_tipo_servico
      FROM vendas v
      LEFT JOIN clientes c ON c.id = v.cliente_id
      LEFT JOIN servicos s ON s.id = v.servico_id
    `
  );

  return rows.map((item) => ({
    ...item,
    valor: Number(item.valor || 0),
  }));
}

router.get(
  "/",
  asyncHandler(async (request, response) => {
    const dataInicio = request.query.data_inicio || "";
    const dataFim = request.query.data_fim || "";
    const [sales, despesas] = await Promise.all([
      fetchSalesForDashboard(),
      query("SELECT id, categoria, valor, data_despesa FROM despesas"),
    ]);

    const vendasFiltradas = sales.filter((item) => isWithinDateRange(item.data_venda, dataInicio, dataFim));
    const despesasFiltradas = despesas.filter((item) => isWithinDateRange(item.data_despesa, dataInicio, dataFim));

    const totalVendas = vendasFiltradas.reduce((sum, item) => sum + Number(item.valor || 0), 0);
    const totalDespesas = despesasFiltradas.reduce((sum, item) => sum + Number(item.valor || 0), 0);
    const pendentes = vendasFiltradas.filter((item) => item.status_pagamento === "pendente");
    const atrasadas = vendasFiltradas.filter((item) => item.status_pagamento === "atrasado");

    const porTipoCliente = vendasFiltradas.reduce((acc, item) => {
      const label = item.cliente_tipo_cliente === "juridica" ? "Pessoa juridica" : "Pessoa fisica";
      acc[label] = (acc[label] || 0) + Number(item.valor || 0);
      return acc;
    }, {});

    const porTipoServico = vendasFiltradas.reduce((acc, item) => {
      const label = item.servico_tipo_servico || "Nao informado";
      acc[label] = (acc[label] || 0) + Number(item.valor || 0);
      return acc;
    }, {});

    response.json({
      success: true,
      data: {
        periodo: {
          data_inicio: dataInicio || "Nao definido",
          data_fim: dataFim || "Nao definido",
        },
        indicadores: {
          total_vendas: {
            valor: totalVendas,
            quantidade: vendasFiltradas.length,
          },
          total_despesas: {
            valor: totalDespesas,
            quantidade: despesasFiltradas.length,
          },
          lucro_estimado: totalVendas - totalDespesas,
          vendas_pendentes: {
            valor: pendentes.reduce((sum, item) => sum + Number(item.valor || 0), 0),
            quantidade: pendentes.length,
          },
          vendas_atrasadas: {
            valor: atrasadas.reduce((sum, item) => sum + Number(item.valor || 0), 0),
            quantidade: atrasadas.length,
          },
        },
        graficos: {
          vendas_por_tipo_cliente: {
            detalhes: Object.entries(porTipoCliente).map(([label, valor]) => ({ label, valor })),
          },
          vendas_por_tipo_servico: {
            detalhes: Object.entries(porTipoServico).map(([label, valor]) => ({ label, valor })),
          },
        },
      },
    });
  })
);

module.exports = router;
