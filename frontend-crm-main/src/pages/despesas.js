import { api, getErrorMessage } from "../scripts/api.js";
import { renderView, showAlert } from "../scripts/ui.js";

const despesasState = {
  items: [],
  meta: null,
  loading: false,
  loaded: false,
  saving: false,
  resetAfterSavePending: false,
  resetCountdown: 0,
  resetTimeoutId: null,
  actionId: null,
  filters: {
    descricao: "",
    categoria: "",
    data_inicio: "",
    data_fim: "",
    valor_min: "",
    valor_max: "",
    ordem: "recentes",
  },
  formMode: "create",
  editingId: null,
  selectedId: null,
  form: {
    descricao: "",
    categoria: "",
    valor: "",
    data_cadastro: "",
    data_despesa: "",
    observacoes: "",
  },
  errors: {},
  notice: "",
};

function clearResetTimers() {
  if (despesasState.resetTimeoutId) {
    clearTimeout(despesasState.resetTimeoutId);
    despesasState.resetTimeoutId = null;
  }
}

function hasActiveFilters() {
  return Object.entries(despesasState.filters)
    .filter(([key]) => key !== "ordem")
    .some(([, value]) => String(value || "").trim());
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value || 0));
}

function formatDate(value) {
  return value ? new Date(`${value}T00:00:00`).toLocaleDateString("pt-BR") : "-";
}

function resetDespesaForm(mode = "create", despesa = null, { clearNotice = true } = {}) {
  despesasState.formMode = mode;
  despesasState.editingId = despesa?.id || null;
  despesasState.errors = {};

  if (clearNotice) {
    despesasState.notice = "";
  }

  despesasState.form = despesa
    ? {
        descricao: despesa.descricao || "",
        categoria: despesa.categoria || "",
        valor: String(despesa.valor ?? ""),
        data_cadastro: despesa.data_cadastro || "",
        data_despesa: despesa.data_despesa || "",
        observacoes: despesa.observacoes || "",
      }
    : {
        descricao: "",
        categoria: "",
        valor: "",
        data_cadastro: "",
        data_despesa: "",
        observacoes: "",
      };
}

function getSortedItems() {
  const items = [...despesasState.items];
  return items.sort((a, b) =>
    despesasState.filters.ordem === "recentes"
      ? String(b.data_despesa).localeCompare(String(a.data_despesa))
      : String(a.data_despesa).localeCompare(String(b.data_despesa))
  );
}

function getSelectedDespesa() {
  return despesasState.items.find((item) => item.id === despesasState.selectedId) || null;
}

function getMetrics() {
  const total = Number(despesasState.meta?.total_valor || 0);
  const quantidade = Number(despesasState.meta?.total_registros || 0);
  const categorias = despesasState.items.reduce((acc, item) => {
    acc[item.categoria] = (acc[item.categoria] || 0) + Number(item.valor || 0);
    return acc;
  }, {});
  const maiorCategoria = Object.entries(categorias).sort((a, b) => b[1] - a[1])[0];

  return [
    {
      label: "Total de despesas",
      value: formatCurrency(total),
      helper: "Somatorio do periodo filtrado",
      icon: "bi-wallet2",
    },
    {
      label: "Quantidade",
      value: String(quantidade),
      helper: "Despesas retornadas pela API",
      icon: "bi-journal-text",
    },
    {
      label: "Maior categoria",
      value: maiorCategoria ? maiorCategoria[0] : "Sem dados",
      helper: maiorCategoria ? formatCurrency(maiorCategoria[1]) : "Nenhuma categoria no periodo",
      icon: "bi-pie-chart",
    },
  ];
}

function getValidationMessage(field) {
  return despesasState.errors[field]
    ? `<div class="invalid-feedback d-block">${despesasState.errors[field]}</div>`
    : "";
}

function validateDespesaForm() {
  const errors = {};
  const valor = Number(despesasState.form.valor);

  if (!despesasState.form.categoria.trim()) {
    errors.categoria = "Categoria e obrigatoria.";
  }

  if (Number.isNaN(valor)) {
    errors.valor = "Informe um valor numerico valido.";
  } else if (valor <= 0) {
    errors.valor = "O valor deve ser maior que zero.";
  }

  if (!despesasState.form.data_despesa) {
    errors.data_despesa = "O vencimento da despesa e obrigatorio.";
  }

  despesasState.errors = errors;
  return Object.keys(errors).length === 0;
}

function renderDetalhesDespesa() {
  const item = getSelectedDespesa();

  if (!item) {
    return `
      <section class="module-card">
        <div class="empty-state">
          <i class="bi bi-receipt fs-1 d-block mb-3"></i>
          <p class="mb-0">Selecione uma despesa para ver os detalhes.</p>
        </div>
      </section>
    `;
  }

  return `
    <section class="module-card">
      <div class="section-header">
        <div>
          <p class="section-label text-muted">Detalhes</p>
          <h3>${item.descricao}</h3>
        </div>
      </div>
      <div class="kpi-list">
        <div class="kpi-row"><span>Categoria</span><strong>${item.categoria}</strong></div>
        <div class="kpi-row"><span>Valor</span><strong>${formatCurrency(item.valor)}</strong></div>
        <div class="kpi-row"><span>Data de cadastro</span><strong>${formatDate(item.data_cadastro) || "-"}</strong></div>
        <div class="kpi-row"><span>Vencimento</span><strong>${formatDate(item.data_despesa)}</strong></div>
        <div class="kpi-row"><span>Observacoes</span><strong>${item.observacoes || "Sem observacoes"}</strong></div>
      </div>
    </section>
  `;
}

function renderDespesasTable() {
  const items = getSortedItems();

  if (despesasState.loading && !items.length) {
    return `
      <div class="empty-state">
        <div class="spinner-border text-primary mb-3" role="status"></div>
        <p class="mb-0">Carregando despesas...</p>
      </div>
    `;
  }

  if (!items.length) {
    return `
      <div class="empty-state">
        <i class="bi bi-receipt-cutoff fs-1 d-block mb-3"></i>
        <h4 class="h5">${hasActiveFilters() ? "Nenhuma despesa encontrada com os filtros atuais" : "Nenhuma despesa encontrada"}</h4>
        <p class="mb-3">${hasActiveFilters() ? "Tente ampliar o periodo, ajustar a faixa de valor ou cadastrar uma nova despesa." : "Cadastre a primeira despesa para alimentar o dashboard e o financeiro."}</p>
        <button class="btn btn-primary" type="button" data-despesa-new>
          <i class="bi bi-plus-circle me-2"></i>Cadastrar primeira despesa
        </button>
      </div>
    `;
  }

  return `
    <div class="table-responsive">
      <table class="table align-middle">
        <thead>
          <tr>
            <th>Descricao</th>
            <th>Categoria</th>
            <th>Valor</th>
            <th>Vencimento da despesa</th>
            <th>Observacoes</th>
            <th>Acoes</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map(
              (item) => `
                <tr>
                  <td>${item.descricao}</td>
                  <td><span class="badge text-bg-secondary">${item.categoria}</span></td>
                  <td><strong>${formatCurrency(item.valor)}</strong></td>
                  <td>${formatDate(item.data_despesa)}</td>
                  <td>${(item.observacoes || "").length > 40 ? `${item.observacoes.slice(0, 40)}...` : item.observacoes || "-"}</td>
                  <td>
                    <div class="d-flex gap-2 flex-wrap">
                      <button class="btn btn-sm btn-outline-secondary" type="button" data-despesa-view="${item.id}" title="Visualizar" ${despesasState.loading || despesasState.saving ? "disabled" : ""}>
                        <i class="bi bi-eye"></i>
                      </button>
                      <button class="btn btn-sm btn-outline-primary" type="button" data-despesa-edit="${item.id}" title="Editar" ${despesasState.loading || despesasState.saving ? "disabled" : ""}>
                        <i class="bi bi-pencil-square"></i>
                      </button>
                      <button class="btn btn-sm btn-outline-danger" type="button" data-despesa-delete="${item.id}" title="Excluir" ${despesasState.actionId === item.id ? "disabled" : ""}>
                        ${despesasState.actionId === item.id ? '<span class="spinner-border spinner-border-sm"></span>' : '<i class="bi bi-trash"></i>'}
                      </button>
                    </div>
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

function renderDespesasContent() {
  const saveButtonDisabled = despesasState.loading || despesasState.saving || despesasState.resetAfterSavePending;
  const saveButtonLabel = despesasState.saving
    ? '<span class="spinner-border spinner-border-sm me-2"></span>Salvando...'
    : despesasState.resetAfterSavePending
      ? `<span class="spinner-border spinner-border-sm me-2"></span>Salvar em ${despesasState.resetCountdown}s`
      : `<i class="bi bi-floppy me-2"></i>${despesasState.formMode === "create" ? "Salvar despesa" : "Salvar alteracoes"}`;

  return `
    <div class="module-grid">
      <section class="module-card">
        <div class="section-header">
          <div>
            <p class="section-label text-muted">${despesasState.formMode === "create" ? "Cadastro" : "Edicao"}</p>
            <h3>${despesasState.formMode === "create" ? "Nova despesa" : "Editar despesa"}</h3>
          </div>
        </div>
        ${despesasState.notice ? `<div class="alert alert-info mb-3">${despesasState.notice}</div>` : ""}
        ${despesasState.saving ? `<div class="alert alert-light mb-3">Salvando dados da despesa...</div>` : ""}
        ${
          despesasState.resetAfterSavePending
            ? `<div class="alert alert-success mb-3">Despesa cadastrada com sucesso. O formulario sera liberado automaticamente em <strong>${despesasState.resetCountdown} segundo${despesasState.resetCountdown === 1 ? "" : "s"}</strong>.</div>`
            : ""
        }
        <form id="despesaForm" class="form-grid">
          <div class="col-12">
            <label class="form-label">Descricao</label>
            <input class="form-control ${despesasState.errors.descricao ? "is-invalid" : ""}" name="descricao" value="${despesasState.form.descricao}" />
            ${getValidationMessage("descricao")}
          </div>
          <div>
            <label class="form-label">Categoria</label>
            <input class="form-control ${despesasState.errors.categoria ? "is-invalid" : ""}" name="categoria" value="${despesasState.form.categoria}" />
            ${getValidationMessage("categoria")}
          </div>
          <div>
            <label class="form-label">Valor</label>
            <input class="form-control ${despesasState.errors.valor ? "is-invalid" : ""}" name="valor" value="${despesasState.form.valor}" />
            ${getValidationMessage("valor")}
          </div>
          <div>
            <label class="form-label">Vencimento da despesa</label>
            <input class="form-control ${despesasState.errors.data_despesa ? "is-invalid" : ""}" type="date" name="data_despesa" value="${despesasState.form.data_despesa}" />
            ${getValidationMessage("data_despesa")}
          </div>
          <div>
            <label class="form-label">Data de cadastro</label>
            <input class="form-control" type="date" name="data_cadastro" value="${despesasState.form.data_cadastro}" />
          </div>
          <div class="col-12">
            <label class="form-label">Observacoes</label>
            <textarea class="form-control" name="observacoes" rows="2">${despesasState.form.observacoes}</textarea>
          </div>
          <div class="col-12 d-flex gap-2 align-items-start">
            <button class="btn btn-primary btn-sm px-3 py-2" type="submit" ${saveButtonDisabled ? "disabled" : ""}>
              ${saveButtonLabel}
            </button>
            <button class="btn btn-outline-secondary btn-sm px-3 py-2" type="button" id="despesaFormReset" ${saveButtonDisabled ? "disabled" : ""}>
              <i class="bi bi-arrow-counterclockwise me-2"></i>Limpar
            </button>
          </div>
        </form>
      </section>
      ${renderDetalhesDespesa()}
    </div>

    <section class="module-card">
      <div class="section-header">
        <div>
          <p class="section-label text-muted">Filtros</p>
          <h3>Refine a consulta financeira</h3>
        </div>
      </div>
      <form id="despesaFilters" class="filter-grid filter-grid-4">
        <div><label class="form-label">Descricao</label><input class="form-control" name="descricao" value="${despesasState.filters.descricao}" /></div>
        <div><label class="form-label">Categoria</label><input class="form-control" name="categoria" value="${despesasState.filters.categoria}" /></div>
        <div><label class="form-label">Data inicial</label><input class="form-control" type="date" name="data_inicio" value="${despesasState.filters.data_inicio}" /></div>
        <div><label class="form-label">Data final</label><input class="form-control" type="date" name="data_fim" value="${despesasState.filters.data_fim}" /></div>
        <div><label class="form-label">Valor minimo</label><input class="form-control" name="valor_min" value="${despesasState.filters.valor_min}" /></div>
        <div><label class="form-label">Valor maximo</label><input class="form-control" name="valor_max" value="${despesasState.filters.valor_max}" /></div>
        <div><label class="form-label">Ordenacao</label><select class="form-select" name="ordem"><option value="recentes" ${despesasState.filters.ordem === "recentes" ? "selected" : ""}>Mais recentes</option><option value="antigas" ${despesasState.filters.ordem === "antigas" ? "selected" : ""}>Mais antigas</option></select></div>
      </form>
    </section>

    <section class="table-card">
      <div class="section-header">
        <div>
          <p class="section-label text-muted">Listagem</p>
          <h3>Despesas cadastradas</h3>
        </div>
      </div>
      ${despesasState.loading && despesasState.items.length ? `<div class="alert alert-light mb-3">Atualizando a tabela de despesas...</div>` : ""}
      ${renderDespesasTable()}
    </section>
  `;
}

async function fetchDespesas() {
  despesasState.loading = true;
  renderDespesasPage();

  try {
    const response = await api.get("/despesas", {
      descricao: despesasState.filters.descricao || undefined,
      categoria: despesasState.filters.categoria || undefined,
      data_inicio: despesasState.filters.data_inicio || undefined,
      data_fim: despesasState.filters.data_fim || undefined,
      valor_min: despesasState.filters.valor_min || undefined,
      valor_max: despesasState.filters.valor_max || undefined,
    });

    despesasState.items = response.data;
    despesasState.meta = response.meta;

    if (!despesasState.selectedId && despesasState.items.length) {
      despesasState.selectedId = despesasState.items[0].id;
    }
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    despesasState.loading = false;
    despesasState.loaded = true;
    renderDespesasPage();
  }
}

async function saveDespesa() {
  if (!validateDespesaForm()) {
    showAlert("Revise os campos destacados antes de salvar a despesa.", "danger");
    renderDespesasPage();
    return;
  }

  const payload = {
    descricao: despesasState.form.descricao,
    categoria: despesasState.form.categoria,
    valor: Number(despesasState.form.valor),
    data_cadastro: despesasState.form.data_cadastro,
    data_despesa: despesasState.form.data_despesa,
    observacoes: despesasState.form.observacoes,
  };

  try {
    despesasState.saving = true;
    renderDespesasPage();
    if (despesasState.formMode === "edit" && despesasState.editingId) {
      await api.put(`/despesas/${despesasState.editingId}`, payload);
      despesasState.notice = "Despesa atualizada com sucesso.";
      showAlert("Alteracoes salvas com sucesso.", "success");
      despesasState.resetAfterSavePending = true;
      despesasState.resetCountdown = 1;
    } else {
      await api.post("/despesas", payload);
      despesasState.notice = "Despesa cadastrada com sucesso.";
      despesasState.resetAfterSavePending = true;
      despesasState.resetCountdown = 1;
      showAlert("Nova despesa cadastrada com sucesso.", "success");
    }
    await fetchDespesas();

    const startCountdown = () => {
      if (despesasState.resetCountdown <= 1) {
        despesasState.resetAfterSavePending = false;
        despesasState.resetCountdown = 0;
        clearResetTimers();
        resetDespesaForm("create", null, { clearNotice: false });
        renderDespesasPage();
        return;
      }

      despesasState.resetCountdown -= 1;
      renderDespesasPage();
      despesasState.resetTimeoutId = setTimeout(startCountdown, 1000);
    };

    clearResetTimers();
    renderDespesasPage();
    despesasState.resetTimeoutId = setTimeout(startCountdown, 1000);
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    despesasState.saving = false;
  }
}

async function viewDespesa(id) {
  try {
    const response = await api.get(`/despesas/${id}`);
    despesasState.selectedId = response.data.id;
    const index = despesasState.items.findIndex((item) => item.id === id);

    if (index >= 0) {
      despesasState.items[index] = response.data;
    }

    renderDespesasPage();
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  }
}

async function editDespesa(id) {
  try {
    const response = await api.get(`/despesas/${id}`);
    despesasState.selectedId = response.data.id;
    resetDespesaForm("edit", response.data);
    renderDespesasPage();
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  }
}

async function removeDespesa(id) {
  const item = despesasState.items.find((despesa) => despesa.id === id);
  if (!item) return;

  if (!window.confirm(`Deseja realmente excluir a despesa "${item.descricao}"? Essa acao impacta o dashboard e os relatorios do periodo.`)) {
    return;
  }

  try {
    despesasState.actionId = id;
    renderDespesasPage();
    await api.delete(`/despesas/${id}`);
    despesasState.notice = "Despesa excluida com sucesso.";
    showAlert("Despesa removida com sucesso.", "success");
    resetDespesaForm("create", null, { clearNotice: false });

    if (despesasState.selectedId === id) {
      despesasState.selectedId = null;
    }

    await fetchDespesas();
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    despesasState.actionId = null;
  }
}

function bindDespesasEvents() {
  document.getElementById("despesaFilters")?.addEventListener("submit", (event) => {
    event.preventDefault();
  });

  document.getElementById("despesaFormReset")?.addEventListener("click", () => {
    clearResetTimers();
    despesasState.resetAfterSavePending = false;
    despesasState.resetCountdown = 0;
    resetDespesaForm("create");
    renderDespesasPage();
  });

  document.getElementById("despesaForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    despesasState.form = {
      descricao: String(formData.get("descricao") || "").trim(),
      categoria: String(formData.get("categoria") || "").trim(),
      valor: String(formData.get("valor") || "").replace(",", "."),
      data_cadastro: String(formData.get("data_cadastro") || ""),
      data_despesa: String(formData.get("data_despesa") || ""),
      observacoes: String(formData.get("observacoes") || "").trim(),
    };

    await saveDespesa();
  });

  const applyFilters = async (event) => {
    const formData = new FormData(event.currentTarget);
    despesasState.filters = {
      descricao: String(formData.get("descricao") || ""),
      categoria: String(formData.get("categoria") || ""),
      data_inicio: String(formData.get("data_inicio") || ""),
      data_fim: String(formData.get("data_fim") || ""),
      valor_min: String(formData.get("valor_min") || ""),
      valor_max: String(formData.get("valor_max") || ""),
      ordem: String(formData.get("ordem") || "recentes"),
    };
    await fetchDespesas();
  };

  document.getElementById("despesaFilters")?.addEventListener("input", applyFilters);
  document.getElementById("despesaFilters")?.addEventListener("change", applyFilters);

  document.querySelectorAll("[data-despesa-view]").forEach((button) => {
    button.addEventListener("click", async () => {
      await viewDespesa(Number(button.getAttribute("data-despesa-view")));
    });
  });

  document.querySelectorAll("[data-despesa-edit]").forEach((button) => {
    button.addEventListener("click", async () => {
      await editDespesa(Number(button.getAttribute("data-despesa-edit")));
    });
  });

  document.querySelectorAll("[data-despesa-delete]").forEach((button) => {
    button.addEventListener("click", async () => {
      await removeDespesa(Number(button.getAttribute("data-despesa-delete")));
    });
  });

  document.querySelectorAll("[data-despesa-new]").forEach((button) => {
    button.addEventListener("click", () => {
      resetDespesaForm("create");
      renderDespesasPage();
    });
  });
}

export function renderDespesasPage() {
  renderView({
    eyebrow: "Financeiro",
    title: "Despesas",
    description:
      "Cadastre, acompanhe e analise despesas do periodo para manter o dashboard e o financeiro sempre atualizados.",
    metrics: getMetrics(),
    actions: [],
    content: renderDespesasContent(),
  });

  bindDespesasEvents();

  if (!despesasState.loaded && !despesasState.loading) {
    fetchDespesas();
  }
}
