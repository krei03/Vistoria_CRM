import { api, getErrorMessage } from "../scripts/api.js";
import { renderView, showAlert } from "../scripts/ui.js";

const vendasState = {
  items: [],
  dependencies: {
    clientes: [],
    servicos: [],
    usuarios: [],
  },
  dependenciesLoading: false,
  loading: false,
  loaded: false,
  dependenciesLoaded: false,
  saving: false,
  filterDebounceId: null,
  resetAfterSavePending: false,
  resetCountdown: 0,
  resetTimeoutId: null,
  filters: {
    documento: "",
    nome_cliente: "",
    placa_veiculo: "",
    nome_veiculo: "",
    modelo_veiculo: "",
    status_pagamento: "",
  },
  form: {
    cliente_id: "",
    servico_id: "",
    valor: "",
    status_pagamento: "pendente",
    data_venda: "",
    data_vencimento: "",
    data_pagamento: "",
    placa_veiculo: "",
    nome_veiculo: "",
    modelo_veiculo: "",
    observacoes: "",
  },
  errors: {},
  notice: "",
  selectedId: null,
  recentCreated: [],
  currentUser: null,
  detailsExpanded: false,
  actionId: null,
};

function clearResetTimers() {
  if (vendasState.resetTimeoutId) {
    clearTimeout(vendasState.resetTimeoutId);
    vendasState.resetTimeoutId = null;
  }
}

function getFocusedFilterState() {
  const activeElement = document.activeElement;

  if (!(activeElement instanceof HTMLInputElement) && !(activeElement instanceof HTMLSelectElement)) {
    return null;
  }

  if (!activeElement.closest("#vendaFilters")) {
    return null;
  }

  return {
    name: activeElement.name,
    selectionStart: activeElement instanceof HTMLInputElement ? activeElement.selectionStart : null,
    selectionEnd: activeElement instanceof HTMLInputElement ? activeElement.selectionEnd : null,
  };
}

function restoreFocusedFilterState(focusState) {
  if (!focusState?.name) {
    return;
  }

  const nextElement = document.querySelector(`#vendaFilters [name="${focusState.name}"]`);

  if (!(nextElement instanceof HTMLElement)) {
    return;
  }

  nextElement.focus({ preventScroll: true });

  if (
    nextElement instanceof HTMLInputElement &&
    focusState.selectionStart !== null &&
    focusState.selectionEnd !== null
  ) {
    nextElement.setSelectionRange(focusState.selectionStart, focusState.selectionEnd);
  }
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value || 0));
}

function formatDecimalInput(value = "") {
  const normalized = String(value)
    .replace(/\./g, ",")
    .replace(/[^\d,]/g, "");

  const parts = normalized.split(",");

  if (parts.length <= 1) {
    return normalized;
  }

  return `${parts[0]},${parts.slice(1).join("").slice(0, 2)}`;
}

function formatDate(value) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString("pt-BR") : "-";
}

function resetVendaForm({ clearNotice = true } = {}) {
  if (clearNotice) {
    vendasState.notice = "";
  }

  vendasState.errors = {};
  vendasState.form = {
    cliente_id: "",
    servico_id: "",
    valor: "",
    status_pagamento: "pendente",
    data_venda: "",
    data_vencimento: "",
    data_pagamento: "",
    placa_veiculo: "",
    nome_veiculo: "",
    modelo_veiculo: "",
    observacoes: "",
  };
}

function getCurrentDependencies() {
  return vendasState.dependencies;
}

function getCurrentList(isAdmin) {
  return isAdmin ? vendasState.items : vendasState.recentCreated;
}

function getSelectedVenda(isAdmin) {
  return getCurrentList(isAdmin).find((item) => item.id === vendasState.selectedId) || null;
}

function getValidationMessage(field) {
  return vendasState.errors[field]
    ? `<div class="invalid-feedback d-block">${vendasState.errors[field]}</div>`
    : "";
}

function validateVendaForm() {
  const errors = {};
  const valor = Number(vendasState.form.valor);

  if (!vendasState.form.cliente_id) {
    errors.cliente_id = "Selecione um cliente ativo.";
  }

  if (!vendasState.form.servico_id) {
    errors.servico_id = "Selecione um servico ativo.";
  }

  if (Number.isNaN(valor) || valor <= 0) {
    errors.valor = "Informe um valor maior que zero.";
  }

  if (!["pago", "pendente", "atrasado"].includes(vendasState.form.status_pagamento)) {
    errors.status_pagamento = "Selecione um status valido.";
  }

  ["data_venda", "data_vencimento", "placa_veiculo", "nome_veiculo", "modelo_veiculo"].forEach((field) => {
    if (!String(vendasState.form[field] || "").trim()) {
      errors[field] = "Campo obrigatorio.";
    }
  });

  if (vendasState.form.status_pagamento === "pago" && !String(vendasState.form.data_pagamento || "").trim()) {
    errors.data_pagamento = "Informe a data de pagamento quando a venda estiver como paga.";
  }

  vendasState.errors = errors;
  return Object.keys(errors).length === 0;
}

function renderDependenciesAlert() {
  const { clientes, servicos, usuarios } = getCurrentDependencies();
  const messages = [];

  if (vendasState.dependenciesLoading) {
    return `
      <div class="alert alert-light mb-3">
        Carregando clientes, servicos e usuarios ativos para liberar o registro da venda...
      </div>
    `;
  }

  if (!clientes.length) {
    messages.push("Cadastre pelo menos um cliente ativo antes de registrar uma venda.");
  }

  if (!servicos.length) {
    messages.push("Cadastre pelo menos um servico ativo antes de registrar uma venda.");
  }

  if (!usuarios.length) {
    messages.push("Cadastre pelo menos um usuario ativo antes de registrar uma venda.");
  }

  if (!messages.length) {
    return `
      <div class="alert alert-success mb-3">
        Dependencias estruturais atendidas. Ja e possivel registrar vendas no sistema.
      </div>
    `;
  }

  return `
    <div class="alert alert-warning mb-3">
      ${messages.map((message) => `<div>${message}</div>`).join("")}
    </div>
  `;
}

function getMetrics(isAdmin) {
  if (!isAdmin) {
    return [];
  }

  const items = getCurrentList(isAdmin);
  const total = items.reduce((acc, item) => acc + Number(item.valor || 0), 0);

  return [
    { label: "Vendas visiveis", value: String(items.length), helper: isAdmin ? "Consulta do backend" : "Criadas nesta sessao", icon: "bi-bag-check" },
    { label: "Valor acumulado", value: formatCurrency(total), helper: "Soma da listagem atual", icon: "bi-cash-stack" },
    { label: "Pendentes", value: String(items.filter((item) => item.status_pagamento === "pendente").length), helper: "Aguardando pagamento", icon: "bi-hourglass-split" },
    { label: "Perfil atual", value: isAdmin ? "Admin" : "Funcionario", helper: isAdmin ? "Consulta e detalhes" : "Registro de vendas", icon: "bi-person-badge" },
  ];
}

function renderVendaDetails(isAdmin) {
  const venda = getSelectedVenda(isAdmin);

  if (!venda) {
    return `
      <section class="module-card">
        <div class="empty-state">
          <i class="bi bi-receipt fs-1 d-block mb-3"></i>
          <p class="mb-0">Selecione uma venda para visualizar os detalhes.</p>
        </div>
      </section>
    `;
  }

  const detailRows = [
    { label: "Servico", value: venda.servico?.tipo_servico || "-" },
    { label: "Responsavel", value: venda.usuario?.nome || "-" },
    { label: "Status", value: venda.status_pagamento },
    { label: "Valor", value: formatCurrency(venda.valor) },
    { label: "Data da venda", value: formatDate(venda.data_venda) },
    { label: "Veiculo", value: `${venda.nome_veiculo} / ${venda.modelo_veiculo}` },
    { label: "Placa", value: venda.placa_veiculo },
  ];

  const visibleRows = vendasState.detailsExpanded ? detailRows : detailRows.slice(0, 4);
  const canToggleDetails = detailRows.length > 4 || Boolean(venda.observacoes);

  return `
    <section class="module-card">
      <div class="section-header">
        <div>
          <p class="section-label text-muted">Detalhes da venda</p>
          <h3>${venda.cliente?.nome || "Cliente nao encontrado"}</h3>
        </div>
        ${
          canToggleDetails
            ? `
              <button class="btn btn-outline-secondary btn-sm" type="button" id="toggleVendaDetails">
                ${vendasState.detailsExpanded ? "Mostrar menos" : "Mostrar tudo"}
              </button>
            `
            : ""
        }
      </div>
      <div class="kpi-list">
        ${visibleRows.map((row) => `<div class="kpi-row"><span>${row.label}</span><strong>${row.value}</strong></div>`).join("")}
      </div>
      ${
        vendasState.detailsExpanded
          ? `
            <div class="alert alert-light border mt-3 mb-0">
              <strong>Observacoes:</strong> ${venda.observacoes}
            </div>
          `
          : ""
      }
    </section>
  `;
}

function renderVendasTable(isAdmin) {
  const items = getCurrentList(isAdmin);

  if (vendasState.loading && !items.length) {
    return `
      <div class="empty-state">
        <div class="spinner-border text-primary mb-3" role="status"></div>
        <p class="mb-0">Carregando vendas...</p>
      </div>
    `;
  }

  if (!items.length) {
    return `
      <div class="empty-state">
        <i class="bi bi-cash-coin fs-1 d-block mb-3"></i>
        <h4 class="h5">Nenhuma venda encontrada</h4>
        <p class="mb-3">${isAdmin ? "Ajuste os filtros para encontrar vendas registradas ou revise os dados informados." : "As vendas criadas nesta sessao aparecerao aqui apos o registro."}</p>
      </div>
    `;
  }

  return `
    <div class="table-responsive">
      <table class="table align-middle">
        <thead>
          <tr>
            <th>Cliente</th>
            <th>Servico</th>
            <th>Usuario responsavel</th>
            <th>Valor</th>
            <th>Status</th>
            <th>Data da venda</th>
            <th>Veiculo</th>
            <th>Acoes</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map(
              (item) => `
                <tr>
                  <td>${item.cliente?.nome || "-"}</td>
                  <td>${item.servico?.tipo_servico || "-"}</td>
                  <td>${item.usuario?.nome || "-"}</td>
                  <td><strong>${formatCurrency(item.valor)}</strong></td>
                  <td><span class="badge rounded-pill ${item.status_pagamento === "pago" ? "text-bg-success" : item.status_pagamento === "atrasado" ? "text-bg-danger" : "text-bg-warning"}">${item.status_pagamento}</span></td>
                  <td>${formatDate(item.data_venda)}</td>
                  <td>${item.nome_veiculo} / ${item.placa_veiculo}</td>
                  <td>
                    ${
                      isAdmin
                        ? `
                          <div class="d-flex gap-2 flex-wrap">
                            <button class="btn btn-sm btn-outline-secondary" type="button" data-venda-view="${item.id}" title="Visualizar detalhes" ${vendasState.loading || vendasState.saving ? "disabled" : ""}>
                              <i class="bi bi-eye"></i>
                            </button>
                            <button class="btn btn-sm btn-outline-danger" type="button" data-venda-delete="${item.id}" title="Excluir venda" ${vendasState.actionId === item.id ? "disabled" : ""}>
                              ${vendasState.actionId === item.id ? '<span class="spinner-border spinner-border-sm"></span>' : '<i class="bi bi-trash"></i>'}
                            </button>
                          </div>
                        `
                        : `<span class="text-muted small">Registro</span>`
                    }
                  </td>
                </tr>
              `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderVendaForm() {
  const { clientes, servicos } = getCurrentDependencies();
  const saveButtonDisabled = vendasState.loading || vendasState.saving || vendasState.resetAfterSavePending;
  const saveButtonLabel = vendasState.saving
    ? '<span class="spinner-border spinner-border-sm me-2"></span>Salvando...'
    : vendasState.resetAfterSavePending
      ? `<span class="spinner-border spinner-border-sm me-2"></span>Salvar em ${vendasState.resetCountdown}s`
      : '<i class="bi bi-floppy me-2"></i>Salvar venda';

  return `
    <section class="module-card">
      <div class="section-header">
        <div>
          <p class="section-label text-muted">Registro</p>
          <h3>Registrar venda</h3>
        </div>
      </div>
      ${vendasState.notice ? `<div class="alert alert-info mb-3">${vendasState.notice}</div>` : ""}
      ${vendasState.saving ? `<div class="alert alert-light mb-3">Registrando a venda...</div>` : ""}
      ${vendasState.resetAfterSavePending ? `<div class="alert alert-success mb-3">Venda cadastrada com sucesso. O formulario sera liberado automaticamente em <strong>${vendasState.resetCountdown} segundo${vendasState.resetCountdown === 1 ? "" : "s"}</strong>.</div>` : ""}
      <form id="vendaForm" class="form-grid">
        <div>
          <label class="form-label">Cliente</label>
          <select class="form-select ${vendasState.errors.cliente_id ? "is-invalid" : ""}" name="cliente_id">
            <option value="">Selecione</option>
            ${clientes.map((item) => `<option value="${item.id}" ${String(vendasState.form.cliente_id) === String(item.id) ? "selected" : ""}>${item.nome}</option>`).join("")}
          </select>
          ${getValidationMessage("cliente_id")}
        </div>
        <div>
          <label class="form-label">Servico</label>
          <select class="form-select ${vendasState.errors.servico_id ? "is-invalid" : ""}" name="servico_id">
            <option value="">Selecione</option>
            ${servicos.map((item) => `<option value="${item.id}" ${String(vendasState.form.servico_id) === String(item.id) ? "selected" : ""}>${item.tipo_servico}</option>`).join("")}
          </select>
          ${getValidationMessage("servico_id")}
        </div>
        <div>
          <label class="form-label">Valor</label>
          <input class="form-control ${vendasState.errors.valor ? "is-invalid" : ""}" name="valor" value="${vendasState.form.valor}" inputmode="decimal" placeholder="0,00" />
          ${getValidationMessage("valor")}
        </div>
        <div>
          <label class="form-label">Status de pagamento</label>
          <select class="form-select ${vendasState.errors.status_pagamento ? "is-invalid" : ""}" name="status_pagamento">
            <option value="pago" ${vendasState.form.status_pagamento === "pago" ? "selected" : ""}>pago</option>
            <option value="pendente" ${vendasState.form.status_pagamento === "pendente" ? "selected" : ""}>pendente</option>
            <option value="atrasado" ${vendasState.form.status_pagamento === "atrasado" ? "selected" : ""}>atrasado</option>
          </select>
          ${getValidationMessage("status_pagamento")}
        </div>
        <div>
          <label class="form-label">Data da venda</label>
          <input class="form-control ${vendasState.errors.data_venda ? "is-invalid" : ""}" type="date" name="data_venda" value="${vendasState.form.data_venda}" />
          ${getValidationMessage("data_venda")}
        </div>
        <div>
          <label class="form-label">Data de vencimento</label>
          <input class="form-control ${vendasState.errors.data_vencimento ? "is-invalid" : ""}" type="date" name="data_vencimento" value="${vendasState.form.data_vencimento}" />
          ${getValidationMessage("data_vencimento")}
        </div>
        <div>
          <label class="form-label">Data de pagamento</label>
          <input class="form-control ${vendasState.errors.data_pagamento ? "is-invalid" : ""}" type="date" name="data_pagamento" value="${vendasState.form.data_pagamento}" />
          ${getValidationMessage("data_pagamento")}
        </div>
        <div>
          <label class="form-label">Placa do veiculo</label>
          <input class="form-control ${vendasState.errors.placa_veiculo ? "is-invalid" : ""}" name="placa_veiculo" value="${vendasState.form.placa_veiculo}" maxlength="7" style="text-transform: uppercase;" />
          ${getValidationMessage("placa_veiculo")}
        </div>
        <div>
          <label class="form-label">Nome do veiculo</label>
          <input class="form-control ${vendasState.errors.nome_veiculo ? "is-invalid" : ""}" name="nome_veiculo" value="${vendasState.form.nome_veiculo}" />
          ${getValidationMessage("nome_veiculo")}
        </div>
        <div>
          <label class="form-label">Modelo do veiculo</label>
          <input class="form-control ${vendasState.errors.modelo_veiculo ? "is-invalid" : ""}" name="modelo_veiculo" value="${vendasState.form.modelo_veiculo}" />
          ${getValidationMessage("modelo_veiculo")}
        </div>
        <div class="col-12 d-flex gap-2">
          <button class="btn btn-primary" type="submit" ${saveButtonDisabled ? "disabled" : ""}>
            ${saveButtonLabel}
          </button>
          <button class="btn btn-outline-secondary" type="button" id="vendaFormReset" ${saveButtonDisabled ? "disabled" : ""}>
            <i class="bi bi-arrow-counterclockwise me-2"></i>Limpar
          </button>
        </div>
      </form>
    </section>
  `;
}

function renderFilters(showHeader = true) {
  return `
    <section class="${showHeader ? "" : "filter-shell-plain"}">
      ${
        showHeader
          ? `
            <div class="section-header">
              <div>
                <p class="section-label text-muted">Filtros obrigatorios</p>
                <h3>Encontre vendas por cliente, veiculo e status</h3>
              </div>
            </div>
          `
          : ""
      }
      <form id="vendaFilters" class="module-grid">
        <div class="module-card">
          <div class="section-header mb-3">
            <div>
              <p class="section-label text-muted">Cliente</p>
              <h3>Busca por documento e responsavel</h3>
            </div>
          </div>
          <div class="d-grid gap-3">
            <div><label class="form-label">CPF ou CNPJ</label><input class="form-control" name="documento" value="${vendasState.filters.documento}" /></div>
            <div><label class="form-label">Nome do cliente</label><input class="form-control" name="nome_cliente" value="${vendasState.filters.nome_cliente}" /></div>
          </div>
        </div>
        <div class="module-card">
          <div class="section-header mb-3">
            <div>
              <p class="section-label text-muted">Veiculo</p>
              <h3>Busca por placa e identificacao</h3>
            </div>
          </div>
          <div class="filter-grid">
            <div><label class="form-label">Placa do veiculo</label><input class="form-control" name="placa_veiculo" value="${vendasState.filters.placa_veiculo}" /></div>
            <div><label class="form-label">Nome do veiculo</label><input class="form-control" name="nome_veiculo" value="${vendasState.filters.nome_veiculo}" /></div>
            <div><label class="form-label">Modelo do veiculo</label><input class="form-control" name="modelo_veiculo" value="${vendasState.filters.modelo_veiculo}" /></div>
            <div><label class="form-label">Status pagamento</label><select class="form-select" name="status_pagamento"><option value="">Todos</option><option value="pago" ${vendasState.filters.status_pagamento === "pago" ? "selected" : ""}>pago</option><option value="pendente" ${vendasState.filters.status_pagamento === "pendente" ? "selected" : ""}>pendente</option><option value="atrasado" ${vendasState.filters.status_pagamento === "atrasado" ? "selected" : ""}>atrasado</option></select></div>
          </div>
        </div>
      </form>
    </section>
  `;
}

function syncVendaFiltersFromForm(form) {
  const formData = new FormData(form);
  vendasState.filters = {
    documento: String(formData.get("documento") || ""),
    nome_cliente: String(formData.get("nome_cliente") || ""),
    placa_veiculo: String(formData.get("placa_veiculo") || ""),
    nome_veiculo: String(formData.get("nome_veiculo") || ""),
    modelo_veiculo: String(formData.get("modelo_veiculo") || ""),
    status_pagamento: String(formData.get("status_pagamento") || ""),
  };
}

async function fetchVendaDependencies() {
  vendasState.dependenciesLoading = true;

  try {
    const response = await api.get("/vendas/dependencies");
    vendasState.dependencies = response.data;
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    vendasState.dependenciesLoaded = true;
    vendasState.dependenciesLoading = false;
  }
}

async function fetchVendasList({ preserveScroll = false, preserveFilterFocus = false, silent = false } = {}) {
  vendasState.loading = true;

  if (!silent) {
    renderVendasPage({ session: { user: { tipo_usuario: "admin" } } }, { preserveScroll, preserveFilterFocus });
  }

  try {
    const response = await api.get("/vendas", {
      documento: vendasState.filters.documento || undefined,
      nome_cliente: vendasState.filters.nome_cliente || undefined,
      placa_veiculo: vendasState.filters.placa_veiculo || undefined,
      nome_veiculo: vendasState.filters.nome_veiculo || undefined,
      modelo_veiculo: vendasState.filters.modelo_veiculo || undefined,
      status_pagamento: vendasState.filters.status_pagamento || undefined,
    });

    vendasState.items = response.data;

    if (!vendasState.selectedId && vendasState.items.length) {
      vendasState.selectedId = vendasState.items[0].id;
      vendasState.detailsExpanded = false;
    }
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    vendasState.loading = false;
    vendasState.loaded = true;
    renderVendasPage({ session: { user: { tipo_usuario: "admin" } } }, { preserveScroll, preserveFilterFocus });
  }
}

async function fetchVendaDetails(id) {
  try {
    const response = await api.get(`/vendas/${id}`);
    vendasState.selectedId = response.data.id;
    vendasState.detailsExpanded = false;
    const index = vendasState.items.findIndex((item) => item.id === id);

    if (index >= 0) {
      vendasState.items[index] = response.data;
    }

    renderVendasPage({ session: { user: { tipo_usuario: "admin" } } });
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  }
}

async function createVenda() {
  if (!validateVendaForm()) {
    showAlert("Revise os campos destacados antes de registrar a venda.", "danger");
    renderVendasPage({ session: { user: { tipo_usuario: "funcionario" } } });
    return;
  }

  if (!vendasState.currentUser?.id) {
    showAlert("Nao foi possivel identificar o usuario logado para registrar a venda.", "danger");
    return;
  }

  try {
    vendasState.saving = true;
    renderVendasPage({ session: { user: { tipo_usuario: "funcionario" } } });
    const response = await api.post("/vendas", {
      cliente_id: Number(vendasState.form.cliente_id),
      servico_id: Number(vendasState.form.servico_id),
      usuario_id: Number(vendasState.currentUser.id),
      valor: Number(vendasState.form.valor),
      status_pagamento: vendasState.form.status_pagamento,
      data_venda: vendasState.form.data_venda,
      data_vencimento: vendasState.form.data_vencimento,
      data_pagamento: vendasState.form.data_pagamento,
      placa_veiculo: vendasState.form.placa_veiculo,
      nome_veiculo: vendasState.form.nome_veiculo,
      modelo_veiculo: vendasState.form.modelo_veiculo,
      observacoes: vendasState.form.observacoes,
    });

    vendasState.recentCreated = [response.data, ...vendasState.recentCreated].slice(0, 10);
    vendasState.selectedId = response.data.id;
    vendasState.detailsExpanded = false;
    vendasState.notice = "Venda cadastrada com sucesso.";
    vendasState.resetAfterSavePending = true;
    vendasState.resetCountdown = 1;
    showAlert("Venda cadastrada com sucesso.", "success");
    renderVendasPage({ session: { user: { tipo_usuario: "funcionario" } } });

    const startCountdown = () => {
      if (vendasState.resetCountdown <= 1) {
        vendasState.resetAfterSavePending = false;
        vendasState.resetCountdown = 0;
        clearResetTimers();
        resetVendaForm();
        renderVendasPage({ session: { user: { tipo_usuario: "funcionario" } } });
        return;
      }

      vendasState.resetCountdown -= 1;
      renderVendasPage({ session: { user: { tipo_usuario: "funcionario" } } });
      vendasState.resetTimeoutId = setTimeout(startCountdown, 1000);
    };

    clearResetTimers();
    vendasState.resetTimeoutId = setTimeout(startCountdown, 1000);
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    vendasState.saving = false;
    renderVendasPage({ session: { user: { tipo_usuario: "funcionario" } } });
  }
}

async function removeVenda(id, isAdmin) {
  const item = getCurrentList(isAdmin).find((venda) => venda.id === id);
  if (!item) return;

  if (!window.confirm(`Deseja realmente excluir a venda de "${item.cliente?.nome || "cliente"}"?`)) {
    return;
  }

  try {
    vendasState.actionId = id;
    renderVendasPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
    await api.delete(`/vendas/${id}`);
    vendasState.items = vendasState.items.filter((venda) => venda.id !== id);
    vendasState.recentCreated = vendasState.recentCreated.filter((venda) => venda.id !== id);

    if (vendasState.selectedId === id) {
      const nextVenda = getCurrentList(isAdmin)[0] || null;
      vendasState.selectedId = nextVenda?.id || null;
      vendasState.detailsExpanded = false;
    }

    vendasState.notice = "Venda excluida com sucesso.";
    showAlert("Venda removida com sucesso.", "success");

    if (isAdmin) {
      await fetchVendasList();
    } else {
      renderVendasPage({ session: { user: { tipo_usuario: "funcionario" } } });
    }
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    vendasState.actionId = null;
    renderVendasPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
  }
}

function bindVendasEvents(isAdmin) {
  document.getElementById("vendaFilters")?.addEventListener("submit", (event) => {
    event.preventDefault();
  });

  document.getElementById("vendasPrimaryAction")?.addEventListener("click", () => {
    resetVendaForm();
    renderVendasPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
  });

  document.getElementById("vendaFormReset")?.addEventListener("click", () => {
    resetVendaForm();
    renderVendasPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
  });

  document.getElementById("vendaForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    vendasState.form = {
      cliente_id: Number(formData.get("cliente_id") || 0),
      servico_id: Number(formData.get("servico_id") || 0),
      valor: formatDecimalInput(formData.get("valor") || "").replace(",", "."),
      status_pagamento: String(formData.get("status_pagamento") || ""),
      data_venda: String(formData.get("data_venda") || ""),
      data_vencimento: String(formData.get("data_vencimento") || ""),
      data_pagamento: String(formData.get("data_pagamento") || ""),
      placa_veiculo: String(formData.get("placa_veiculo") || "").trim().toUpperCase(),
      nome_veiculo: String(formData.get("nome_veiculo") || "").trim(),
      modelo_veiculo: String(formData.get("modelo_veiculo") || "").trim(),
      observacoes: "Sem observacoes.",
    };

    await createVenda();
  });

  document.getElementById("vendaForm")?.addEventListener("input", (event) => {
    if (event.target.name === "placa_veiculo") {
      event.target.value = String(event.target.value || "")
        .replace(/[^a-zA-Z0-9]/g, "")
        .toUpperCase()
        .slice(0, 7);
      return;
    }

    if (event.target.name !== "valor") {
      return;
    }

    event.target.value = formatDecimalInput(event.target.value);
  });

  const applyFilters = async (form) => {
    syncVendaFiltersFromForm(form);

    if (isAdmin) {
      await fetchVendasList({ preserveScroll: true, preserveFilterFocus: true, silent: true });
    } else {
      renderVendasPage(
        { session: { user: { tipo_usuario: "funcionario" } } },
        { preserveScroll: true, preserveFilterFocus: true }
      );
    }
  };

  document.getElementById("vendaFilters")?.addEventListener("input", (event) => {
    syncVendaFiltersFromForm(event.currentTarget);

    if (vendasState.filterDebounceId) {
      clearTimeout(vendasState.filterDebounceId);
    }

    vendasState.filterDebounceId = setTimeout(() => {
      applyFilters(event.currentTarget);
    }, 400);
  });
  document.getElementById("vendaFilters")?.addEventListener("change", async (event) => {
    if (vendasState.filterDebounceId) {
      clearTimeout(vendasState.filterDebounceId);
    }

    await applyFilters(event.currentTarget);
  });

  document.querySelectorAll("[data-venda-view]").forEach((button) => {
    button.addEventListener("click", async () => {
      await fetchVendaDetails(Number(button.getAttribute("data-venda-view")));
    });
  });

  document.querySelectorAll("[data-venda-delete]").forEach((button) => {
    button.addEventListener("click", async () => {
      await removeVenda(Number(button.getAttribute("data-venda-delete")), isAdmin);
    });
  });

  document.getElementById("toggleVendaDetails")?.addEventListener("click", () => {
    vendasState.detailsExpanded = !vendasState.detailsExpanded;
    renderVendasPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
  });
}

export function renderVendasPage({ session }, { preserveScroll = false, preserveFilterFocus = false } = {}) {
  const isAdmin = session?.user?.tipo_usuario === "admin";
  const scrollY = preserveScroll ? window.scrollY : 0;
  const focusState = preserveFilterFocus ? getFocusedFilterState() : null;
  if (session?.user?.id) {
    vendasState.currentUser = session.user;
  }

  renderView({
    eyebrow: "Comercial",
    title: "Vendas",
    description:
      "Gerencie o fluxo comercial com filtros por cliente e veiculo, consulta detalhada para admin e registro operacional para funcionario.",
    metrics: getMetrics(isAdmin),
    actions: [],
    content: isAdmin
      ? `
          <div class="module-grid sales-layout">
            ${renderVendaForm()}
            <div class="page-region">
              ${renderFilters()}
              ${renderVendaDetails(true)}
            </div>
          </div>
          <section class="table-card">
            <div class="section-header">
              <div>
                <p class="section-label text-muted">Listagem</p>
                <h3>Vendas registradas</h3>
              </div>
            </div>
            ${vendasState.loading && vendasState.items.length ? `<div class="alert alert-light mb-3">Atualizando a listagem de vendas...</div>` : ""}
            ${renderVendasTable(true)}
          </section>
        `
      : `
          <div class="module-grid sales-layout">
            ${renderVendaForm()}
            <div class="page-region">
              <section class="module-card">
                <div class="section-header">
                  <div>
                    <p class="section-label text-muted">Filtros obrigatorios</p>
                    <h3>Encontre vendas por cliente, veiculo e status</h3>
                  </div>
                </div>
                ${renderFilters(false)}
              </section>
              <section class="table-card">
                <div class="section-header">
                  <div>
                    <p class="section-label text-muted">Listagem</p>
                    <h3>Vendas registradas nesta sessao</h3>
                  </div>
                </div>
                ${renderVendasTable(false)}
              </section>
            </div>
          </div>
        `,
  });

  bindVendasEvents(isAdmin);

  if (preserveScroll) {
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: scrollY, left: 0, behavior: "auto" });
    });
  }

  if (preserveFilterFocus) {
    window.requestAnimationFrame(() => {
      restoreFocusedFilterState(focusState);
    });
  }

  if (!vendasState.dependenciesLoaded && !vendasState.dependenciesLoading) {
    fetchVendaDependencies().then(() => {
      renderVendasPage({ session });
    });
  }

  if (isAdmin && !vendasState.loaded && !vendasState.loading) {
    fetchVendasList();
  }
}
