import { request } from "../scripts/api.js";
import { renderView, showAlert } from "../scripts/ui.js";

const dashboardState = {
  loading: false,
  loaded: false,
  error: "",
  period: {
    data_inicio: "",
    data_fim: "",
  },
  data: null,
  vendas: [],
  despesas: [],
};

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value || 0));
}

function getQueryString() {
  const params = new URLSearchParams();

  if (dashboardState.period.data_inicio) {
    params.set("data_inicio", dashboardState.period.data_inicio);
  }

  if (dashboardState.period.data_fim) {
    params.set("data_fim", dashboardState.period.data_fim);
  }

  const query = params.toString();
  return query ? `?${query}` : "";
}

async function loadDashboardData() {
  dashboardState.loading = true;
  dashboardState.error = "";
  renderDashboardPage();

  try {
    const [dashboardResponse, vendasResponse, despesasResponse] = await Promise.all([
      request(`/dashboard${getQueryString()}`),
      request("/vendas"),
      request("/despesas"),
    ]);
    dashboardState.data = dashboardResponse.data;
    dashboardState.vendas = vendasResponse.data || [];
    dashboardState.despesas = despesasResponse.data || [];
    dashboardState.loaded = true;
  } catch (error) {
    dashboardState.error = error.message || "Nao foi possivel carregar o dashboard.";
    dashboardState.data = null;
    dashboardState.vendas = [];
    dashboardState.despesas = [];
  } finally {
    dashboardState.loading = false;
    renderDashboardPage();
  }
}

function normalizeDate(value) {
  return value ? new Date(`${String(value).slice(0, 10)}T00:00:00`) : null;
}

function formatShortDate(value) {
  return value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR") : "-";
}

function getDaysUntil(date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const target = new Date(date);
  target.setHours(0, 0, 0, 0);

  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function getTopStoresThisMonth() {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const totalsByStore = dashboardState.vendas.reduce((acc, item) => {
    const saleDate = normalizeDate(item.data_venda);

    if (!saleDate || saleDate.getMonth() !== currentMonth || saleDate.getFullYear() !== currentYear) {
      return acc;
    }

    const label = item.cliente?.nome || "Cliente sem nome";
    acc[label] = (acc[label] || 0) + Number(item.valor || 0);
    return acc;
  }, {});

  return Object.entries(totalsByStore)
    .map(([label, valor]) => ({ label, valor }))
    .sort((a, b) => Number(b.valor) - Number(a.valor))
    .slice(0, 4);
}

function getCollectionsSummary() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const filtered = dashboardState.vendas.filter((item) => {
    if (!dashboardState.period.data_inicio && !dashboardState.period.data_fim) {
      return true;
    }

    const saleDate = String(item.data_venda || "").slice(0, 10);

    if (dashboardState.period.data_inicio && saleDate < dashboardState.period.data_inicio) {
      return false;
    }

    if (dashboardState.period.data_fim && saleDate > dashboardState.period.data_fim) {
      return false;
    }

    return true;
  });

  const abertas = filtered.filter((item) => item.status_pagamento !== "pago");
  const dentroDoPrazo = abertas
    .filter((item) => {
      const dueDate = normalizeDate(item.data_vencimento);
      return dueDate && dueDate >= today && item.status_pagamento !== "atrasado";
    })
    .sort((a, b) => String(a.data_vencimento || "").localeCompare(String(b.data_vencimento || "")));

  const inadimplentes = abertas
    .filter((item) => {
      const dueDate = normalizeDate(item.data_vencimento);
      return item.status_pagamento === "atrasado" || (dueDate && dueDate < today);
    })
    .sort((a, b) => String(a.data_vencimento || "").localeCompare(String(b.data_vencimento || "")));

  return { dentroDoPrazo, inadimplentes };
}

function getDashboardAlerts() {
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const despesasProximas = dashboardState.despesas
    .filter((item) => item?.data_despesa)
    .map((item) => {
      const dueDate = normalizeDate(item.data_despesa);
      const daysLeft = dueDate ? getDaysUntil(dueDate) : null;
      return { ...item, dueDate, daysLeft };
    })
    .filter((item) => item.dueDate && item.daysLeft >= 0 && item.daysLeft <= 3)
    .sort((a, b) => String(a.data_despesa || "").localeCompare(String(b.data_despesa || "")));

  const clientesInadimplentesMes = dashboardState.vendas
    .filter((item) => item.status_pagamento !== "pago")
    .map((item) => {
      const dueDate = normalizeDate(item.data_vencimento);
      return { ...item, dueDate };
    })
    .filter((item) => {
      if (!item.dueDate || item.dueDate >= now) {
        return false;
      }

      return item.dueDate.getMonth() === now.getMonth() && item.dueDate.getFullYear() === now.getFullYear();
    })
    .sort((a, b) => String(a.data_vencimento || "").localeCompare(String(b.data_vencimento || "")));

  return { despesasProximas, clientesInadimplentesMes };
}

function renderDashboardAlerts() {
  const { despesasProximas, clientesInadimplentesMes } = getDashboardAlerts();

  if (!despesasProximas.length && !clientesInadimplentesMes.length) {
    return "";
  }

  return `
    <section class="module-card">
      <div class="section-header">
        <div>
          <p class="section-label text-muted">Alertas</p>
          <h3>Acompanhamento automatico</h3>
        </div>
      </div>
      <div class="dashboard-alerts">
        ${
          despesasProximas.length
            ? `
              <div class="alert alert-warning mb-0">
                <div class="dashboard-alert-title">
                  <i class="bi bi-bell me-2"></i>Despesas a vencer em ate 3 dias
                </div>
                <div class="dashboard-alert-list">
                  ${despesasProximas
                    .map(
                      (item) => `
                        <div class="dashboard-alert-item">
                          <strong>${item.descricao || item.categoria || "Despesa sem descricao"}</strong>
                          <span>${formatCurrency(item.valor)} - vence em ${formatShortDate(item.data_despesa)}</span>
                        </div>
                      `
                    )
                    .join("")}
                </div>
              </div>
            `
            : ""
        }
        ${
          clientesInadimplentesMes.length
            ? `
              <div class="alert alert-danger mb-0">
                <div class="dashboard-alert-title">
                  <i class="bi bi-exclamation-triangle me-2"></i>Clientes em atraso no mes atual
                </div>
                <div class="dashboard-alert-list">
                  ${clientesInadimplentesMes
                    .map(
                      (item) => `
                        <div class="dashboard-alert-item">
                          <strong>${item.cliente?.nome || "Cliente sem nome"}</strong>
                          <span>${formatCurrency(item.valor)} - venceu em ${formatShortDate(item.data_vencimento)}</span>
                        </div>
                      `
                    )
                    .join("")}
                </div>
              </div>
            `
            : ""
        }
      </div>
    </section>
  `;
}

function renderCollectionsTable(summary) {
  const items = [
    ...summary.dentroDoPrazo.map((item) => ({
      ...item,
      situacao_label: "Dentro do prazo",
      situacao_badge: "text-bg-success",
    })),
    ...summary.inadimplentes.map((item) => ({
      ...item,
      situacao_label: "Inadimplente",
      situacao_badge: "text-bg-danger",
    })),
  ].sort((a, b) => String(a.data_vencimento || "").localeCompare(String(b.data_vencimento || "")));

  return `
    <section class="table-card">
      <div class="section-header">
        <div>
          <p class="section-label text-muted">Cobranca</p>
          <h3>Clientes com cobranca em aberto</h3>
        </div>
        <span class="badge rounded-pill text-bg-dark">${items.length}</span>
      </div>
      ${
        items.length
          ? `
            <div class="table-responsive">
              <table class="table align-middle">
                <thead>
                  <tr>
                    <th>Loja / CPF</th>
                    <th>Servico</th>
                    <th>Valor</th>
                    <th>Vencimento</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${items
                    .map(
                      (item) => `
                        <tr>
                          <td>
                            <div class="d-flex flex-column gap-1">
                              <strong>${item.cliente?.nome || "-"}</strong>
                              <span class="text-muted small">${item.cliente?.tipo_cliente === "juridica" ? item.cliente?.cnpj || "-" : item.cliente?.cpf || "-"}</span>
                              <span class="badge rounded-pill ${item.situacao_label === "Inadimplente" ? "text-bg-danger" : "text-bg-warning"} align-self-start">
                                ${item.situacao_label === "Inadimplente" ? "inadimplente" : "deve"}
                              </span>
                            </div>
                          </td>
                          <td>${item.servico?.tipo_servico || "-"}</td>
                          <td><strong>${formatCurrency(item.valor)}</strong></td>
                          <td>${formatShortDate(item.data_vencimento)}</td>
                          <td><span class="badge rounded-pill ${item.status_pagamento === "atrasado" ? "text-bg-danger" : "text-bg-warning"}">${item.status_pagamento}</span></td>
                        </tr>
                      `
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          `
          : `
            <div class="empty-state">
              <i class="bi bi-wallet2 fs-1 d-block mb-3"></i>
              <p class="mb-0">Nenhum cliente com cobranca em aberto no periodo consultado.</p>
            </div>
          `
      }
    </section>
  `;
}

function getMetrics() {
  const indicadores = dashboardState.data?.indicadores;

  if (!indicadores) {
    return [
      { label: "Total de vendas", value: "--", helper: "Aguardando dados", icon: "bi-graph-up-arrow" },
      { label: "Total de despesas", value: "--", helper: "Aguardando dados", icon: "bi-cash-stack" },
      { label: "Lucro estimado", value: "--", helper: "Aguardando dados", icon: "bi-pie-chart" },
      { label: "Pendencias", value: "--", helper: "Aguardando dados", icon: "bi-exclamation-triangle" },
    ];
  }

  return [
    {
      label: "Total de vendas",
      value: formatCurrency(indicadores.total_vendas.valor),
      helper: `${indicadores.total_vendas.quantidade} vendas no periodo`,
      icon: "bi-graph-up-arrow",
    },
    {
      label: "Total de despesas",
      value: formatCurrency(indicadores.total_despesas.valor),
      helper: `${indicadores.total_despesas.quantidade} despesas no periodo`,
      icon: "bi-cash-stack",
    },
    {
      label: "Lucro estimado",
      value: formatCurrency(indicadores.lucro_estimado),
      helper: "Receita menos despesas",
      icon: "bi-pie-chart",
    },
    {
      label: "Pendencias",
      value: String(
        Number(indicadores.vendas_pendentes.quantidade) + Number(indicadores.vendas_atrasadas.quantidade)
      ),
      helper: `${indicadores.vendas_pendentes.quantidade} pendentes e ${indicadores.vendas_atrasadas.quantidade} atrasadas`,
      icon: "bi-exclamation-triangle",
    },
  ];
}

function renderChart(details = []) {
  if (!details.length) {
    return `
      <div class="empty-state">
        <i class="bi bi-bar-chart fs-1 d-block mb-3"></i>
        <p class="mb-0">Sem dados para o periodo selecionado.</p>
      </div>
    `;
  }

  const maxValue = Math.max(...details.map((item) => Number(item.valor)), 1);
  const tones = ["emerald", "amber", "cyan", "rose"];

  return `
    <div class="fake-chart">
      ${details
        .map(
          (item, index) => `
            <div class="bar bar-${tones[index % tones.length]}" style="height: ${Math.max((Number(item.valor) / maxValue) * 100, 18)}%">
              <span class="bar-label">${item.label}</span>
              <strong class="bar-value">${formatCurrency(item.valor)}</strong>
            </div>
          `
        )
        .join("")}
    </div>
  `;
}

function renderContent() {
  if (dashboardState.loading) {
    return `
      <section class="module-card">
        <div class="empty-state">
          <div class="spinner-border text-primary mb-3" role="status"></div>
          <p class="mb-0">Carregando indicadores do dashboard...</p>
        </div>
      </section>
    `;
  }

  if (dashboardState.error) {
    return `
      <section class="module-card">
        <div class="empty-state">
          <i class="bi bi-exclamation-octagon fs-1 d-block mb-3 text-danger"></i>
          <h4 class="h5">Nao foi possivel carregar o dashboard</h4>
          <p class="mb-3">${dashboardState.error}</p>
          <button class="btn btn-primary" type="button" id="dashboardRetryButton">
            <i class="bi bi-arrow-clockwise me-2"></i>Tentar novamente
          </button>
        </div>
      </section>
    `;
  }

  const indicadores = dashboardState.data?.indicadores;
  const graficos = dashboardState.data?.graficos;
  const cobranca = getCollectionsSummary();
  const topStoresThisMonth = getTopStoresThisMonth();

  return `
    <section class="module-card">
      <div class="section-header">
        <div>
          <p class="section-label text-muted">Filtro por periodo</p>
          <h3>Consulte o desempenho financeiro do admin</h3>
        </div>
      </div>
      <form id="dashboardPeriodForm" class="filter-grid">
        <div>
          <label class="form-label">Data inicial</label>
          <input class="form-control" type="date" name="data_inicio" value="${dashboardState.period.data_inicio}" />
        </div>
        <div>
          <label class="form-label">Data final</label>
          <input class="form-control" type="date" name="data_fim" value="${dashboardState.period.data_fim}" />
        </div>
        <div class="d-flex align-items-end gap-2">
          <button class="btn btn-primary" type="submit">
            <i class="bi bi-funnel me-2"></i>Aplicar periodo
          </button>
          <button class="btn btn-outline-secondary" type="button" id="dashboardClearFilter">
            Limpar
          </button>
        </div>
      </form>
    </section>

    ${renderDashboardAlerts()}

    <div class="module-grid">
      <section class="module-card">
        <div class="section-header">
          <div>
            <p class="section-label text-muted">Resumo de cobranca</p>
            <h3>Vendas pendentes e atrasadas</h3>
          </div>
        </div>
        <div class="kpi-list">
          <div class="kpi-row"><span>Vendas pendentes</span><strong>${indicadores ? formatCurrency(indicadores.vendas_pendentes.valor) : "--"}</strong></div>
          <div class="kpi-row"><span>Quantidade pendente</span><strong>${indicadores ? indicadores.vendas_pendentes.quantidade : "--"}</strong></div>
          <div class="kpi-row"><span>Vendas atrasadas</span><strong>${indicadores ? formatCurrency(indicadores.vendas_atrasadas.valor) : "--"}</strong></div>
          <div class="kpi-row"><span>Quantidade atrasada</span><strong>${indicadores ? indicadores.vendas_atrasadas.quantidade : "--"}</strong></div>
        </div>
      </section>
      ${renderCollectionsTable(cobranca)}
    </div>

    <div class="widget-grid">
      <section class="module-card">
        <div class="section-header">
          <div>
            <p class="section-label text-muted">Grafico</p>
            <h3>Desempenho das Lojas</h3>
          </div>
        </div>
        ${renderChart(topStoresThisMonth)}
      </section>

      <section class="module-card">
        <div class="section-header">
          <div>
            <p class="section-label text-muted">Grafico</p>
            <h3>Vendas por tipo de servico</h3>
          </div>
        </div>
        ${renderChart(graficos?.vendas_por_tipo_servico?.detalhes || [])}
      </section>
    </div>
  `;
}

function bindDashboardEvents() {
  document.getElementById("dashboardRefreshButton")?.addEventListener("click", () => {
    loadDashboardData();
  });

  document.getElementById("dashboardRetryButton")?.addEventListener("click", () => {
    loadDashboardData();
  });

  document.getElementById("dashboardPeriodForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    dashboardState.period = {
      data_inicio: String(formData.get("data_inicio") || ""),
      data_fim: String(formData.get("data_fim") || ""),
    };
    loadDashboardData();
  });

  document.getElementById("dashboardClearFilter")?.addEventListener("click", () => {
    dashboardState.period = {
      data_inicio: "",
      data_fim: "",
    };
    loadDashboardData();
  });
}

export function renderDashboardPage() {
  renderView({
    eyebrow: "Gestao executiva",
    title: "Dashboard administrativo",
    description:
      "Acompanhe vendas, despesas, lucro estimado e distribuicao operacional por perfil de cliente e tipo de servico.",
    metrics: getMetrics(),
    actions: [
      { label: "Atualizar painel", icon: "bi-arrow-clockwise", variant: "btn-primary", id: "dashboardRefreshButton" },
    ],
    content: renderContent(),
  });

  bindDashboardEvents();

  if (!dashboardState.loaded && !dashboardState.loading && !dashboardState.error) {
    loadDashboardData();
  }

  if (dashboardState.error) {
    showAlert(dashboardState.error, "danger");
  }
}
