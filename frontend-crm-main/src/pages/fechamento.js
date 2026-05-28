import { api, getErrorMessage } from "../scripts/api.js";
import { renderView, showAlert } from "../scripts/ui.js";

const fechamentoState = {
  session: null,
  loading: false,
  loaded: false,
  filtersLoaded: false,
  printing: false,
  filtersOptions: {
    clientes: [],
    meses: [],
  },
  filters: {
    mes: "",
    mes_inicio: "",
    mes_fim: "",
    cliente_id: "",
  },
  report: {
    filtros_aplicados: {
      mes: "",
      mes_inicio: "",
      mes_fim: "",
      cliente_id: null,
      cliente_nome: "",
    },
    resumo: {
      total_vistorias: 0,
      total_faturado: 0,
      quantidade_carros: 0,
      quantidade_motos: 0,
      quantidade_caminhoes: 0,
    },
    total_geral: 0,
    detalhamento: [],
  },
};

function rerender() {
  renderFechamentoPage({ session: fechamentoState.session });
}

function getCurrentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value || 0));
}

function formatDate(value) {
  return value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR") : "-";
}

function formatMonthLabel(value) {
  if (!value || !/^\d{4}-\d{2}$/.test(String(value))) {
    return "Todos os meses";
  }

  const [year, month] = String(value).split("-");
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
}

function formatPeriodLabel(start, end) {
  if (!start && !end) {
    return "Todos os meses";
  }

  if (start && (!end || start === end)) {
    return formatMonthLabel(start);
  }

  return `${formatMonthLabel(start)} ate ${formatMonthLabel(end)}`;
}

function formatVehicleType(value) {
  const normalized = String(value || "").toLowerCase();

  if (normalized === "carro") return "Carro";
  if (normalized === "moto") return "Moto";
  if (normalized === "caminhao") return "Caminhao";
  if (!normalized) return "Todos";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function getSummaryCards() {
  const resumo = fechamentoState.report.resumo;

  return [
    { label: "Total de vistorias", value: String(resumo.total_vistorias) },
    { label: "Total faturado", value: formatCurrency(resumo.total_faturado) },
  ];
}

function renderSummaryCards() {
  return `
    <div class="fechamento-summary-grid">
      ${getSummaryCards()
        .map(
          (item) => `
            <article class="module-card fechamento-summary-card">
              <p class="section-label text-muted">${item.label}</p>
              <strong>${item.value}</strong>
            </article>
          `
        )
        .join("")}
    </div>
  `;
}

function renderPrintMeta() {
  const applied = fechamentoState.report.filtros_aplicados;

  return `
      <div class="fechamento-print-meta">
      <div><span>Periodo selecionado</span><strong>${formatPeriodLabel(applied.mes_inicio || applied.mes || fechamentoState.filters.mes_inicio || fechamentoState.filters.mes, applied.mes_fim || fechamentoState.filters.mes_fim)}</strong></div>
      <div><span>Loja</span><strong>${applied.cliente_nome || "Todas as lojas"}</strong></div>
    </div>
  `;
}

function renderFilters() {
  const options = fechamentoState.filtersOptions;

  return `
    <section class="module-card fechamento-filter-card no-print">
      <div class="section-header">
        <div>
          <p class="section-label text-muted">Fechamento mensal</p>
          <h3>Fechamento Mensal por Loja</h3>
        </div>
      </div>
      <form id="fechamentoFiltersForm" class="fechamento-filter-grid">
        <div class="fechamento-filter-fields">
          <div>
            <label class="form-label">Mes inicial</label>
            <input class="form-control" type="month" name="mes_inicio" value="${fechamentoState.filters.mes_inicio}" />
          </div>
          <div>
            <label class="form-label">Mes final</label>
            <input class="form-control" type="month" name="mes_fim" value="${fechamentoState.filters.mes_fim}" />
          </div>
          <div>
            <label class="form-label">Loja</label>
            <select class="form-select" name="cliente_id">
              <option value="">Todas as lojas</option>
              ${options.clientes
                .map(
                  (item) => `
                    <option value="${item.id}" ${String(fechamentoState.filters.cliente_id) === String(item.id) ? "selected" : ""}>
                      ${item.nome}
                    </option>
                  `
                )
                .join("")}
            </select>
          </div>
        </div>
        <div class="fechamento-filter-actions">
          <button class="btn btn-primary" type="submit" ${fechamentoState.loading ? "disabled" : ""}>
            <i class="bi bi-funnel me-2"></i>Filtrar
          </button>
          <button class="btn btn-outline-secondary" type="button" id="fechamentoClearFilters" ${fechamentoState.loading ? "disabled" : ""}>
            Limpar filtros
          </button>
          <button class="btn btn-outline-dark" type="button" id="fechamentoPrintButton" ${fechamentoState.loading ? "disabled" : ""}>
            <i class="bi bi-printer me-2"></i>Imprimir relatorio
          </button>
        </div>
      </form>
    </section>
  `;
}

function renderTable() {
  const items = fechamentoState.report.detalhamento;

  if (fechamentoState.loading && !items.length) {
    return `
      <section class="module-card">
        <div class="empty-state">
          <div class="spinner-border text-primary mb-3" role="status"></div>
          <p class="mb-0">Carregando fechamento mensal...</p>
        </div>
      </section>
    `;
  }

  if (!items.length) {
    return `
      <section class="table-card">
        <div class="empty-state">
          <i class="bi bi-journal-x fs-1 d-block mb-3"></i>
          <h4 class="h5">Nenhuma vistoria encontrada</h4>
          <p class="mb-0">Ajuste mes ou loja para montar o fechamento do periodo.</p>
        </div>
      </section>
    `;
  }

  return `
    <section class="table-card fechamento-report-table-wrap">
      <div class="table-responsive">
        <table class="table align-middle fechamento-report-table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Loja</th>
              <th>Placa</th>
              <th>Veiculo</th>
              <th>Servico</th>
              <th>Valor</th>
              <th>Funcionario responsavel</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (item) => `
                  <tr>
                    <td>${formatDate(item.data_vistoria)}</td>
                    <td>
                      <div class="d-flex flex-column gap-1">
                        <strong>${item.cliente}</strong>
                        ${item.documento ? `<span class="text-muted small">${item.documento}</span>` : ""}
                      </div>
                    </td>
                    <td>${item.placa || "-"}</td>
                    <td>${item.veiculo || "-"}</td>
                    <td>${item.servico || "-"}</td>
                    <td><strong>${formatCurrency(item.valor)}</strong></td>
                    <td>${item.funcionario || "-"}</td>
                    <td>
                      <span class="badge rounded-pill ${item.status === "pago" ? "text-bg-success" : item.status === "atrasado" ? "text-bg-danger" : "text-bg-warning"}">
                        ${item.status || "-"}
                      </span>
                    </td>
                  </tr>
                `
              )
              .join("")}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="5"><strong>Total geral do relatorio</strong></td>
              <td colspan="3"><strong>${formatCurrency(fechamentoState.report.total_geral)}</strong></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  `;
}

function renderContent() {
  return `
    ${renderFilters()}
    <section class="fechamento-report-shell print-root" id="fechamentoPrintableArea">
      <div class="fechamento-report-header print-only-block">
        <p class="section-label">Relatorio gerencial</p>
        <h2>Fechamento Mensal por Loja</h2>
      </div>
      ${renderPrintMeta()}
      ${renderSummaryCards()}
      ${renderTable()}
    </section>
  `;
}

async function loadFilterOptions() {
  const response = await api.get("/fechamento-mensal/filtros");
  fechamentoState.filtersOptions = response.data;

  if (!fechamentoState.filters.mes) {
    const availableCurrentMonth = response.data?.meses?.includes(getCurrentMonthValue());
    fechamentoState.filters.mes = availableCurrentMonth ? getCurrentMonthValue() : response.data?.meses?.[0] || getCurrentMonthValue();
  }

  if (!fechamentoState.filters.mes_inicio) {
    fechamentoState.filters.mes_inicio = fechamentoState.filters.mes;
  }

  if (!fechamentoState.filters.mes_fim) {
    fechamentoState.filters.mes_fim = fechamentoState.filters.mes;
  }
}

async function loadReport() {
  fechamentoState.loading = true;
  rerender();

  try {
    const response = await api.get("/fechamento-mensal", {
      mes: fechamentoState.filters.mes || undefined,
      mes_inicio: fechamentoState.filters.mes_inicio || undefined,
      mes_fim: fechamentoState.filters.mes_fim || undefined,
      cliente_id: fechamentoState.filters.cliente_id || undefined,
    });

    fechamentoState.report = response.data;
    fechamentoState.loaded = true;
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    fechamentoState.loaded = true;
    fechamentoState.loading = false;
    rerender();
  }
}

function resetFilters() {
  fechamentoState.filters = {
    mes: fechamentoState.filtersOptions?.meses?.[0] || getCurrentMonthValue(),
    mes_inicio: fechamentoState.filtersOptions?.meses?.[0] || getCurrentMonthValue(),
    mes_fim: fechamentoState.filtersOptions?.meses?.[0] || getCurrentMonthValue(),
    cliente_id: "",
  };
}

function finishPrintMode() {
  fechamentoState.printing = false;
  document.body.classList.remove("fechamento-print-mode");
}

function printReport() {
  fechamentoState.printing = true;
  document.body.classList.add("fechamento-print-mode");

  const cleanup = () => {
    window.removeEventListener("afterprint", cleanup);
    finishPrintMode();
  };

  window.addEventListener("afterprint", cleanup);
  window.print();

  window.setTimeout(() => {
    if (fechamentoState.printing) {
      cleanup();
    }
  }, 1000);
}

function bindEvents() {
  document.getElementById("fechamentoFiltersForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const mesInicio = String(formData.get("mes_inicio") || "");
    const mesFim = String(formData.get("mes_fim") || "");
    const normalizedStart = mesInicio && mesFim && mesInicio > mesFim ? mesFim : mesInicio;
    const normalizedEnd = mesInicio && mesFim && mesInicio > mesFim ? mesInicio : mesFim;

    fechamentoState.filters = {
      mes: normalizedStart,
      mes_inicio: normalizedStart,
      mes_fim: normalizedEnd || normalizedStart,
      cliente_id: String(formData.get("cliente_id") || ""),
    };

    await loadReport();
  });

  document.getElementById("fechamentoClearFilters")?.addEventListener("click", async () => {
    resetFilters();
    rerender();
    await loadReport();
  });

  document.getElementById("fechamentoPrintButton")?.addEventListener("click", () => {
    printReport();
  });
}

export function renderFechamentoPage({ session } = {}) {
  if (session?.user) {
    fechamentoState.session = session;
  }

  if (session?.user?.tipo_usuario !== "admin") {
    showAlert("Voce nao possui permissao para acessar o fechamento mensal.", "danger");
    return;
  }

  renderView({
    eyebrow: "Relatorios",
    title: "Fechamento Mensal por Loja",
    description:
      "Filtre o periodo, acompanhe o volume de vistorias por loja e imprima um relatorio limpo para envio da loja.",
    metrics: [],
    actions: [],
    content: renderContent(),
  });

  bindEvents();

  if (!fechamentoState.filtersLoaded && !fechamentoState.loading) {
    fechamentoState.filtersLoaded = true;
    loadFilterOptions()
      .then(() => loadReport())
      .catch((error) => {
        fechamentoState.filtersLoaded = false;
        showAlert(getErrorMessage(error), "danger");
      });
    return;
  }

  if (!fechamentoState.loaded && !fechamentoState.loading) {
    loadReport();
  }
}
