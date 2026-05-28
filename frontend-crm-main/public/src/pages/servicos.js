import { api, getErrorMessage } from "../scripts/api.js";
import { renderView, showAlert } from "../scripts/ui.js";

const SERVICE_TYPES = [
  "vistoria de transferencia",
  "vistoria de infracao de transito",
  "vistoria cautelar",
  "vistoria renave",
];

const VEHICLE_TYPES = ["carro", "moto", "caminhao"];
const DEFAULT_VEHICLE_TYPE = "carro";

const servicosState = {
  items: [],
  loading: false,
  loaded: false,
  saving: false,
  resetAfterSavePending: false,
  resetCountdown: 0,
  resetTimeoutId: null,
  actionId: null,
  filters: {
    tipo_servico: "",
    tipo_veiculo: "",
    status: "",
  },
  formMode: "create",
  editingId: null,
  form: {
    tipo_servico: SERVICE_TYPES[0],
    descricao: "",
    valor_base: "",
    ativo: true,
  },
  errors: {},
  notice: "",
};

function clearResetTimers() {
  if (servicosState.resetTimeoutId) {
    clearTimeout(servicosState.resetTimeoutId);
    servicosState.resetTimeoutId = null;
  }
}

function hasActiveFilters() {
  return Object.values(servicosState.filters).some((value) => String(value || "").trim());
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

function resetServicoForm(mode = "create", item = null, { clearNotice = true } = {}) {
  servicosState.formMode = mode;
  servicosState.editingId = item?.id || null;
  servicosState.errors = {};

  if (clearNotice) {
    servicosState.notice = "";
  }

  servicosState.form = item
    ? {
        tipo_servico: item.tipo_servico,
        descricao: item.descricao,
        valor_base: String(item.valor_base),
        ativo: Boolean(item.ativo),
      }
    : {
        tipo_servico: SERVICE_TYPES[0],
        descricao: "",
        valor_base: "",
        ativo: true,
      };
}

function getValidationMessage(field) {
  return servicosState.errors[field]
    ? `<div class="invalid-feedback d-block">${servicosState.errors[field]}</div>`
    : "";
}

function validateServicoForm() {
  const errors = {};
  const valor = Number(servicosState.form.valor_base);

  if (!SERVICE_TYPES.includes(servicosState.form.tipo_servico)) {
    errors.tipo_servico = "Selecione um tipo de servico permitido.";
  }

  if (Number.isNaN(valor) || valor < 0) {
    errors.valor_base = "Informe um valor base numerico valido.";
  }

  servicosState.errors = errors;
  return Object.keys(errors).length === 0;
}

function getMetrics() {
  const ativos = servicosState.items.filter((item) => item.ativo).length;
  const total = servicosState.items.length;
  const media =
    total > 0
      ? servicosState.items.reduce((acc, item) => acc + Number(item.valor_base || 0), 0) / total
      : 0;

  return [
    { label: "Servicos ativos", value: String(ativos), helper: "Disponiveis para novas vendas", icon: "bi-tools" },
    { label: "Catalogo total", value: String(total), helper: "Ativos e inativos", icon: "bi-card-list" },
    { label: "Ticket base medio", value: formatCurrency(media), helper: "Media atual do catalogo", icon: "bi-currency-dollar" },
    { label: "Regra critica", value: "Protegida", helper: "Servico inativo bloqueia novas vendas", icon: "bi-shield-check" },
  ];
}

function renderServicosTable() {
  if (servicosState.loading && !servicosState.items.length) {
    return `
      <div class="empty-state">
        <div class="spinner-border text-primary mb-3" role="status"></div>
        <p class="mb-0">Carregando servicos...</p>
      </div>
    `;
  }

  if (!servicosState.items.length) {
    return `
      <div class="empty-state">
        <i class="bi bi-tools fs-1 d-block mb-3"></i>
        <h4 class="h5">${hasActiveFilters() ? "Nenhum servico encontrado com os filtros atuais" : "Nenhum servico encontrado"}</h4>
        <p class="mb-3">${hasActiveFilters() ? "Ajuste os filtros para encontrar servicos ja cadastrados ou crie um novo item." : "Cadastre o primeiro servico para liberar novas vendas no sistema."}</p>
        <button class="btn btn-primary" type="button" data-servico-new>
          <i class="bi bi-plus-circle me-2"></i>Cadastrar primeiro servico
        </button>
      </div>
    `;
  }

  return `
    <div class="table-responsive">
      <table class="table align-middle servicos-table">
        <thead>
          <tr>
            <th>Tipo de servico</th>
            <th>Tipo de veiculo</th>
            <th>Descricao</th>
            <th>Valor base</th>
            <th>Status</th>
            <th>Acoes</th>
          </tr>
        </thead>
        <tbody>
          ${servicosState.items
            .map(
              (item) => `
                <tr>
                  <td>${item.tipo_servico}</td>
                  <td><span class="badge text-bg-secondary">${item.tipo_veiculo}</span></td>
                  <td>${item.descricao}</td>
                  <td><strong>${formatCurrency(item.valor_base)}</strong></td>
                  <td><span class="badge rounded-pill ${item.ativo ? "text-bg-success" : "text-bg-danger"}">${item.ativo ? "Ativo" : "Inativo"}</span></td>
                  <td>
                    <div class="d-flex gap-2 flex-wrap">
                      <button class="btn btn-sm btn-outline-primary" type="button" data-servico-edit="${item.id}" title="Editar" ${servicosState.loading || servicosState.saving ? "disabled" : ""}>
                        <i class="bi bi-pencil-square"></i>
                      </button>
                      <button class="btn btn-sm ${item.ativo ? "btn-outline-danger" : "btn-outline-success"}" type="button" data-servico-toggle="${item.id}" title="${item.ativo ? "Inativar" : "Ativar"}" ${servicosState.actionId === item.id ? "disabled" : ""}>
                        ${servicosState.actionId === item.id ? '<span class="spinner-border spinner-border-sm"></span>' : `<i class="bi ${item.ativo ? "bi-toggle-off" : "bi-toggle-on"}"></i>`}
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

function renderServicosContent() {
  const ativos = servicosState.items.filter((item) => item.ativo).length;
  const saveButtonDisabled = servicosState.loading || servicosState.saving || servicosState.resetAfterSavePending;
  const saveButtonLabel = servicosState.saving
    ? '<span class="spinner-border spinner-border-sm me-2"></span>Salvando...'
    : servicosState.resetAfterSavePending
      ? `<span class="spinner-border spinner-border-sm me-2"></span>Salvar em ${servicosState.resetCountdown}s`
      : `<i class="bi bi-floppy me-2"></i>${servicosState.formMode === "create" ? "Salvar servico" : "Salvar alteracoes"}`;

  return `
    <div class="module-grid">
      <section class="module-card">
        <div class="section-header">
          <div>
            <p class="section-label text-muted">${servicosState.formMode === "create" ? "Cadastro" : "Edicao"}</p>
            <h3>${servicosState.formMode === "create" ? "Novo servico" : "Editar servico"}</h3>
          </div>
        </div>
        ${servicosState.notice ? `<div class="alert alert-info mb-3">${servicosState.notice}</div>` : ""}
        ${servicosState.saving ? `<div class="alert alert-light mb-3">Salvando dados do servico...</div>` : ""}
        ${
          servicosState.resetAfterSavePending
            ? `<div class="alert alert-success mb-3">Servico cadastrado com sucesso. O formulario sera liberado automaticamente em <strong>${servicosState.resetCountdown} segundo${servicosState.resetCountdown === 1 ? "" : "s"}</strong>.</div>`
            : ""
        }
        <form id="servicoForm" class="service-form-grid">
          <div class="service-form-main">
            <label class="form-label">Tipo de servico</label>
            <select class="form-select ${servicosState.errors.tipo_servico ? "is-invalid" : ""}" name="tipo_servico">
              ${SERVICE_TYPES.map((type) => `<option value="${type}" ${servicosState.form.tipo_servico === type ? "selected" : ""}>${type}</option>`).join("")}
            </select>
            ${getValidationMessage("tipo_servico")}
          </div>
          <div class="service-form-side">
            <label class="form-label">Valor base</label>
            <input class="form-control ${servicosState.errors.valor_base ? "is-invalid" : ""}" name="valor_base" value="${servicosState.form.valor_base}" inputmode="decimal" placeholder="0,00" />
            ${getValidationMessage("valor_base")}
          </div>
          <div class="service-form-main service-form-description">
            <label class="form-label">Descricao</label>
            <textarea class="form-control ${servicosState.errors.descricao ? "is-invalid" : ""}" name="descricao" rows="4">${servicosState.form.descricao}</textarea>
            ${getValidationMessage("descricao")}
          </div>
          <div class="service-form-side service-form-meta">
            <div class="form-check form-switch">
              <input class="form-check-input" type="checkbox" role="switch" id="servicoStatusSwitch" name="ativo" ${servicosState.form.ativo ? "checked" : ""} />
              <label class="form-check-label" for="servicoStatusSwitch">Servico ativo</label>
            </div>
            <div class="d-flex gap-2 flex-wrap">
              <button class="btn btn-primary" type="submit" ${saveButtonDisabled ? "disabled" : ""}>
                ${saveButtonLabel}
              </button>
              <button class="btn btn-outline-secondary" type="button" id="servicoFormReset" ${saveButtonDisabled ? "disabled" : ""}>
                <i class="bi bi-arrow-counterclockwise me-2"></i>Limpar
              </button>
            </div>
          </div>
        </form>
      </section>

      <section class="module-card">
        <div class="section-header">
          <div>
            <p class="section-label text-muted">Filtros</p>
            <h3>Consulte o catalogo de servicos</h3>
          </div>
        </div>
        <form id="servicoFilters" class="filter-grid">
          <div>
            <label class="form-label">Tipo de servico</label>
            <select class="form-select" name="tipo_servico">
              <option value="">Todos</option>
              ${SERVICE_TYPES.map((type) => `<option value="${type}" ${servicosState.filters.tipo_servico === type ? "selected" : ""}>${type}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="form-label">Tipo de veiculo</label>
            <select class="form-select" name="tipo_veiculo">
              <option value="">Todos</option>
              ${VEHICLE_TYPES.map((type) => `<option value="${type}" ${servicosState.filters.tipo_veiculo === type ? "selected" : ""}>${type}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="form-label">Status</label>
            <select class="form-select" name="status">
              <option value="">Todos</option>
              <option value="ativo" ${servicosState.filters.status === "ativo" ? "selected" : ""}>Ativo</option>
              <option value="inativo" ${servicosState.filters.status === "inativo" ? "selected" : ""}>Inativo</option>
            </select>
          </div>
        </form>
        <div class="alert alert-warning mt-4 mb-0">
          Servico inativo nao pode ser usado em novas vendas. Hoje ha <strong>${ativos}</strong> servicos ativos no catalogo.
        </div>
      </section>
    </div>

    <section class="table-card">
      <div class="section-header">
        <div>
          <p class="section-label text-muted">Listagem</p>
          <h3>Servicos cadastrados</h3>
        </div>
      </div>
      ${servicosState.loading && servicosState.items.length ? `<div class="alert alert-light mb-3">Atualizando o catalogo de servicos...</div>` : ""}
      ${renderServicosTable()}
    </section>
  `;
}

async function fetchServicos() {
  servicosState.loading = true;
  renderServicosPage();

  try {
    const response = await api.get("/servicos", {
      tipo_servico: servicosState.filters.tipo_servico || undefined,
      tipo_veiculo: servicosState.filters.tipo_veiculo || undefined,
      ativo: servicosState.filters.status || undefined,
    });
    servicosState.items = response.data;
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    servicosState.loading = false;
    servicosState.loaded = true;
    renderServicosPage();
  }
}

async function saveServico() {
  if (!validateServicoForm()) {
    showAlert("Revise os campos destacados antes de salvar o servico.", "danger");
    renderServicosPage();
    return;
  }

  const payload = {
    tipo_servico: servicosState.form.tipo_servico,
    tipo_veiculo: DEFAULT_VEHICLE_TYPE,
    descricao: servicosState.form.descricao,
    valor_base: Number(servicosState.form.valor_base),
    ativo: servicosState.form.ativo,
  };

  try {
    servicosState.saving = true;
    renderServicosPage();
    if (servicosState.formMode === "edit" && servicosState.editingId) {
      await api.put(`/servicos/${servicosState.editingId}`, payload);
      servicosState.notice = "Servico atualizado com sucesso.";
      showAlert("Alteracoes salvas com sucesso.", "success");
      servicosState.resetAfterSavePending = true;
      servicosState.resetCountdown = 1;
    } else {
      await api.post("/servicos", payload);
      servicosState.notice = "Servico cadastrado com sucesso.";
      servicosState.resetAfterSavePending = true;
      servicosState.resetCountdown = 1;
      showAlert("Novo servico cadastrado com sucesso.", "success");
    }
    await fetchServicos();

    const startCountdown = () => {
      if (servicosState.resetCountdown <= 1) {
        servicosState.resetAfterSavePending = false;
        servicosState.resetCountdown = 0;
        clearResetTimers();
        resetServicoForm("create", null, { clearNotice: false });
        renderServicosPage();
        return;
      }

      servicosState.resetCountdown -= 1;
      renderServicosPage();
      servicosState.resetTimeoutId = setTimeout(startCountdown, 1000);
    };

    clearResetTimers();
    renderServicosPage();
    servicosState.resetTimeoutId = setTimeout(startCountdown, 1000);
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    servicosState.saving = false;
  }
}

async function toggleServicoStatus(id) {
  const item = servicosState.items.find((servico) => servico.id === id);
  if (!item) return;

  if (!window.confirm(item.ativo ? `Deseja realmente inativar o servico "${item.tipo_servico}"? Ele deixara de ficar disponivel para novas vendas.` : `Deseja reativar o servico "${item.tipo_servico}" para voltar ao catalogo ativo?`)) {
    return;
  }

  try {
    servicosState.actionId = id;
    renderServicosPage();
    await api.patch(`/servicos/${id}/status`, { ativo: !item.ativo });
    servicosState.notice = `Servico ${item.ativo ? "inativado" : "ativado"} com sucesso.`;
    showAlert("Status do servico atualizado com sucesso.", "success");
    await fetchServicos();
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    servicosState.actionId = null;
  }
}

async function loadServicoForEdit(id) {
  try {
    const response = await api.get(`/servicos/${id}`);
    resetServicoForm("edit", response.data);
    renderServicosPage();
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  }
}

function bindServicosEvents() {
  document.getElementById("servicoFilters")?.addEventListener("submit", (event) => {
    event.preventDefault();
  });

  document.getElementById("servicoFormReset")?.addEventListener("click", () => {
    clearResetTimers();
    servicosState.resetAfterSavePending = false;
    servicosState.resetCountdown = 0;
    resetServicoForm("create");
    renderServicosPage();
  });

  document.getElementById("servicoForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    servicosState.form = {
      tipo_servico: String(formData.get("tipo_servico") || ""),
      descricao: String(formData.get("descricao") || "").trim(),
      valor_base: formatDecimalInput(formData.get("valor_base") || "").replace(",", "."),
      ativo: formData.get("ativo") === "on",
    };

    await saveServico();
  });

  document.getElementById("servicoForm")?.addEventListener("input", (event) => {
    if (event.target.name !== "valor_base") {
      return;
    }

    event.target.value = formatDecimalInput(event.target.value);
  });

  const filtersForm = document.getElementById("servicoFilters");
  const applyFilters = async (event) => {
    const formData = new FormData(event.currentTarget);
    servicosState.filters = {
      tipo_servico: String(formData.get("tipo_servico") || ""),
      tipo_veiculo: String(formData.get("tipo_veiculo") || ""),
      status: String(formData.get("status") || ""),
    };
    await fetchServicos();
  };

  filtersForm?.addEventListener("input", applyFilters);
  filtersForm?.addEventListener("change", applyFilters);

  document.querySelectorAll("[data-servico-edit]").forEach((button) => {
    button.addEventListener("click", async () => {
      await loadServicoForEdit(Number(button.getAttribute("data-servico-edit")));
    });
  });

  document.querySelectorAll("[data-servico-toggle]").forEach((button) => {
    button.addEventListener("click", async () => {
      await toggleServicoStatus(Number(button.getAttribute("data-servico-toggle")));
    });
  });

  document.querySelectorAll("[data-servico-new]").forEach((button) => {
    button.addEventListener("click", () => {
      resetServicoForm("create");
      renderServicosPage();
    });
  });
}

export function renderServicosPage() {
  renderView({
    eyebrow: "Catalogo operacional",
    title: "Servicos",
    description:
      "Mantenha o catalogo de servicos atualizado e controle o que pode ou nao entrar em novas vendas.",
    metrics: getMetrics(),
    actions: [],
    content: renderServicosContent(),
  });

  bindServicosEvents();

  if (!servicosState.loaded && !servicosState.loading) {
    fetchServicos();
  }
}
