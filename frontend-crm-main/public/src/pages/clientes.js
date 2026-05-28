import { api, getErrorMessage } from "../scripts/api.js";
import { renderView, showAlert } from "../scripts/ui.js";
import { attachCnpjMask, attachCpfMask, attachPhoneMask, formatCnpj, formatCpf, formatPhone } from "../scripts/utils/phone.js";

const clientesState = {
  items: [],
  showAll: false,
  loading: false,
  loaded: false,
  saving: false,
  resetAfterSavePending: false,
  resetCountdown: 0,
  resetTimeoutId: null,
  actionId: null,
  filterDebounceId: null,
  filters: { nome: "", telefone: "", tipo_cliente: "", status: "" },
  formMode: "create",
  editingId: null,
  selectedId: null,
  form: {
    tipo_cliente: "fisica",
    nome: "",
    cpf: "",
    cnpj: "",
    telefone: "",
    endereco: "",
    ativo: true,
  },
  errors: {},
  notice: "",
};

const CLIENTES_FILTER_DEBOUNCE_MS = 120;

function clearResetTimers() {
  if (clientesState.resetTimeoutId) {
    clearTimeout(clientesState.resetTimeoutId);
    clientesState.resetTimeoutId = null;
  }
}

function getFocusedFilterState() {
  const activeElement = document.activeElement;

  if (!(activeElement instanceof HTMLInputElement) && !(activeElement instanceof HTMLSelectElement)) {
    return null;
  }

  if (!activeElement.closest("#clienteFilters")) {
    return null;
  }

  return {
    name: activeElement.name,
    tagName: activeElement.tagName,
    selectionStart: activeElement instanceof HTMLInputElement ? activeElement.selectionStart : null,
    selectionEnd: activeElement instanceof HTMLInputElement ? activeElement.selectionEnd : null,
  };
}

function restoreFocusedFilterState(focusState) {
  if (!focusState?.name) {
    return;
  }

  const nextElement = document.querySelector(`#clienteFilters [name="${focusState.name}"]`);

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

function hasActiveFilters() {
  return Object.values(clientesState.filters).some((value) => String(value || "").trim());
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString("pt-BR") : "-";
}

function resetClienteForm(mode = "create", cliente = null, { clearNotice = true } = {}) {
  clientesState.formMode = mode;
  clientesState.editingId = cliente?.id || null;
  clientesState.errors = {};
  if (clearNotice) clientesState.notice = "";
  clientesState.form = cliente
    ? {
        tipo_cliente: cliente.tipo_cliente,
        nome: cliente.nome || "",
        cpf: cliente.cpf || "",
        cnpj: cliente.cnpj || "",
        telefone: cliente.telefone || "",
        endereco: cliente.endereco || "",
        ativo: Boolean(cliente.ativo),
      }
    : {
        tipo_cliente: "fisica",
        nome: "",
        cpf: "",
        cnpj: "",
        telefone: "",
        endereco: "",
        ativo: true,
      };
}

function getSelectedCliente() {
  return clientesState.items.find((item) => item.id === clientesState.selectedId) || null;
}

function getMetrics(isAdmin) {
  const ativos = clientesState.items.filter((item) => item.ativo !== false).length;
  const pf = clientesState.items.filter((item) => item.tipo_cliente === "fisica").length;
  const pj = clientesState.items.filter((item) => item.tipo_cliente === "juridica").length;

  return [
    { label: "Clientes ativos", value: String(ativos), helper: `${clientesState.items.length} carregados`, icon: "bi-people-fill" },
    { label: "Pessoas fisicas", value: String(pf), helper: "Cadastros PF", icon: "bi-person-badge" },
    { label: "Pessoas juridicas", value: String(pj), helper: "Cadastros PJ", icon: "bi-buildings" },
    { label: "Visao atual", value: isAdmin ? "Admin" : "Funcionario", helper: isAdmin ? "Completa" : "Simplificada", icon: "bi-shield-lock" },
  ];
}

function getValidationMessage(field) {
  return clientesState.errors[field]
    ? `<div class="invalid-feedback d-block">${clientesState.errors[field]}</div>`
    : "";
}

function validateClienteForm() {
  const errors = {};

  if (!["fisica", "juridica"].includes(clientesState.form.tipo_cliente)) {
    errors.tipo_cliente = "Selecione um tipo de cliente valido.";
  }

  if (!clientesState.form.nome.trim()) {
    errors.nome = "Nome e obrigatorio.";
  }

  if (!clientesState.form.telefone.trim()) {
    errors.telefone = "Telefone e obrigatorio.";
  }

  if (clientesState.form.tipo_cliente === "fisica" && !clientesState.form.cpf.trim()) {
    errors.cpf = "CPF e obrigatorio para cliente PF.";
  }

  if (clientesState.form.tipo_cliente === "juridica" && !clientesState.form.cnpj.trim()) {
    errors.cnpj = "CNPJ e obrigatorio para cliente PJ.";
  }

  clientesState.errors = errors;
  return Object.keys(errors).length === 0;
}

function renderClienteDetails() {
  const cliente = getSelectedCliente();

  if (!cliente) {
    return `<section class="module-card"><div class="empty-state"><i class="bi bi-person-vcard fs-1 d-block mb-3"></i><p class="mb-0">Selecione um cliente para visualizar os detalhes.</p></div></section>`;
  }

  return `
    <section class="module-card">
      <div class="section-header"><div><p class="section-label text-muted">Detalhes do cliente</p><h3>${cliente.nome}</h3></div></div>
      <div class="kpi-list">
        <div class="kpi-row"><span>Tipo</span><strong>${cliente.tipo_cliente === "fisica" ? "Pessoa fisica" : "Pessoa juridica"}</strong></div>
        <div class="kpi-row"><span>Documento</span><strong>${cliente.tipo_cliente === "fisica" ? cliente.cpf : cliente.cnpj}</strong></div>
        <div class="kpi-row"><span>Telefone</span><strong>${cliente.telefone || "-"}</strong></div>
        <div class="kpi-row"><span>Status</span><strong>${cliente.ativo ? "Ativo" : "Inativo"}</strong></div>
        <div class="kpi-row"><span>Criado em</span><strong>${formatDate(cliente.created_at)}</strong></div>
      </div>
      <div class="alert alert-light border mt-3 mb-0"><strong>Endereco:</strong> ${cliente.endereco || "Nao informado"}</div>
    </section>
  `;
}

function buildClientesTable(isAdmin) {
  if (clientesState.loading && !clientesState.items.length) {
    return `<div class="empty-state"><div class="spinner-border text-primary mb-3"></div><p class="mb-0">Carregando clientes...</p></div>`;
  }

  if (!clientesState.items.length) {
    return `
      <div class="empty-state">
        <i class="bi bi-people fs-1 d-block mb-3"></i>
        <h4 class="h5">${hasActiveFilters() ? "Nenhum cliente encontrado com os filtros atuais" : "Nenhum cliente encontrado"}</h4>
        <p class="mb-3">${hasActiveFilters() ? "Refine os filtros ou cadastre um novo cliente para continuar." : "Cadastre o primeiro cliente para iniciar o fluxo comercial."}</p>
        <button class="btn btn-primary" type="button" data-cliente-new><i class="bi bi-person-plus me-2"></i>Cadastrar primeiro cliente</button>
      </div>
    `;
  }

  const visibleItems = clientesState.showAll ? clientesState.items : clientesState.items.slice(0, 4);

  return `
    <div class="table-responsive">
      <table class="table align-middle">
        <thead>
          <tr>
            <th>Nome</th>
            ${isAdmin ? "<th>Tipo</th><th>Documento</th>" : ""}
            <th>Telefone</th>
            ${isAdmin ? "<th>Email</th><th>Status</th><th>Criado em</th><th>Acoes</th>" : ""}
          </tr>
        </thead>
        <tbody>
          ${visibleItems
            .map(
              (item) => `
                <tr>
                  <td>${item.nome}</td>
                  ${isAdmin ? `<td><span class="badge text-bg-secondary">${item.tipo_cliente === "fisica" ? "PF" : "PJ"}</span></td><td>${item.tipo_cliente === "fisica" ? item.cpf : item.cnpj}</td>` : ""}
                  <td>${item.telefone || "-"}</td>
                  ${
                    isAdmin
                      ? `<td><span class="badge rounded-pill ${item.ativo ? "text-bg-success" : "text-bg-danger"}">${item.ativo ? "Ativo" : "Inativo"}</span></td><td>${formatDate(item.created_at)}</td><td><div class="d-flex gap-2 flex-wrap"><button class="btn btn-sm btn-outline-secondary" type="button" data-cliente-view="${item.id}" ${clientesState.loading || clientesState.saving ? "disabled" : ""}><i class="bi bi-eye"></i></button><button class="btn btn-sm btn-outline-primary" type="button" data-cliente-edit="${item.id}" ${clientesState.loading || clientesState.saving ? "disabled" : ""}><i class="bi bi-pencil-square"></i></button><button class="btn btn-sm ${item.ativo ? "btn-outline-danger" : "btn-outline-success"}" type="button" data-cliente-toggle="${item.id}" ${clientesState.actionId === item.id ? "disabled" : ""}>${clientesState.actionId === item.id ? '<span class="spinner-border spinner-border-sm"></span>' : `<i class="bi ${item.ativo ? "bi-person-dash" : "bi-person-check"}"></i>`}</button></div></td>`
                      : ""
                  }
                </tr>
              `
            )
            .join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderClientesContent(isAdmin) {
  const showCpf = clientesState.form.tipo_cliente === "fisica";
  const showCnpj = clientesState.form.tipo_cliente === "juridica";
  const saveButtonDisabled = clientesState.saving || clientesState.resetAfterSavePending;
  const saveButtonLabel = clientesState.saving
    ? '<span class="spinner-border spinner-border-sm me-2"></span>Salvando...'
    : clientesState.resetAfterSavePending
      ? `<span class="spinner-border spinner-border-sm me-2"></span>Novo cadastro em ${clientesState.resetCountdown}s`
      : `<i class="bi bi-floppy me-2"></i>${clientesState.formMode === "create" ? "Salvar cliente" : "Salvar alteracoes"}`;

  return `
    <div class="module-grid">
      <section class="module-card">
        <div class="section-header"><div><p class="section-label text-muted">${clientesState.formMode === "create" ? "Cadastro" : "Edicao"}</p><h3>${clientesState.formMode === "create" ? "Novo cliente" : "Editar cliente"}</h3></div></div>
        ${clientesState.notice ? `<div class="alert alert-info mb-3">${clientesState.notice}</div>` : ""}
        ${clientesState.saving ? `<div class="alert alert-light mb-3">Salvando dados do cliente...</div>` : ""}
        ${clientesState.resetAfterSavePending ? `<div class="alert alert-success mb-3">Cliente cadastrado com sucesso. O formulario sera liberado automaticamente em <strong>${clientesState.resetCountdown} segundo${clientesState.resetCountdown === 1 ? "" : "s"}</strong>.</div>` : ""}
        <form id="clienteForm" class="form-grid">
          <div><label class="form-label">Tipo de cliente</label><select class="form-select ${clientesState.errors.tipo_cliente ? "is-invalid" : ""}" name="tipo_cliente"><option value="fisica" ${clientesState.form.tipo_cliente === "fisica" ? "selected" : ""}>Pessoa fisica</option><option value="juridica" ${clientesState.form.tipo_cliente === "juridica" ? "selected" : ""}>Pessoa juridica</option></select>${getValidationMessage("tipo_cliente")}</div>
          <div><label class="form-label">Nome</label><input class="form-control ${clientesState.errors.nome ? "is-invalid" : ""}" name="nome" value="${clientesState.form.nome}" />${getValidationMessage("nome")}</div>
          <div><label class="form-label">CPF</label><input class="form-control ${clientesState.errors.cpf ? "is-invalid" : ""}" name="cpf" value="${clientesState.form.cpf}" inputmode="numeric" maxlength="14" ${showCpf ? "" : "disabled"} />${getValidationMessage("cpf")}</div>
          <div><label class="form-label">CNPJ</label><input class="form-control ${clientesState.errors.cnpj ? "is-invalid" : ""}" name="cnpj" value="${clientesState.form.cnpj}" inputmode="numeric" maxlength="18" ${showCnpj ? "" : "disabled"} />${getValidationMessage("cnpj")}</div>
          <div><label class="form-label">Telefone</label><input class="form-control ${clientesState.errors.telefone ? "is-invalid" : ""}" name="telefone" value="${clientesState.form.telefone}" inputmode="numeric" autocomplete="tel" maxlength="15" />${getValidationMessage("telefone")}</div>
          <div class="col-12"><label class="form-label">Endereco</label><input class="form-control" name="endereco" value="${clientesState.form.endereco}" /></div>
          ${isAdmin ? `<div class="col-12"><div class="form-check form-switch mt-2"><input class="form-check-input" type="checkbox" role="switch" id="clienteStatusSwitch" name="ativo" ${clientesState.form.ativo ? "checked" : ""} /><label class="form-check-label" for="clienteStatusSwitch">Cliente ativo</label></div></div>` : ""}
          <div class="col-12 d-flex gap-2"><button class="btn btn-primary" type="submit" ${saveButtonDisabled ? "disabled" : ""}>${saveButtonLabel}</button><button class="btn btn-outline-secondary" type="button" id="clienteFormReset" ${saveButtonDisabled ? "disabled" : ""}><i class="bi bi-arrow-counterclockwise me-2"></i>Limpar</button></div>
        </form>
      </section>
      ${
        isAdmin
          ? renderClienteDetails()
          : `
            <div class="page-region">
              <section class="module-card">
                <div class="section-header"><div><p class="section-label text-muted">Filtros basicos</p><h3>Consulte clientes por nome, contato e perfil</h3></div></div>
                <form id="clienteFilters" class="filter-grid">
                  <div><label class="form-label">Nome</label><input class="form-control" name="nome" value="${clientesState.filters.nome}" /></div>
                  <div><label class="form-label">Telefone</label><input class="form-control" name="telefone" value="${clientesState.filters.telefone}" /></div>
                  <div><label class="form-label">Tipo</label><select class="form-select" name="tipo_cliente"><option value="">Todos</option><option value="fisica" ${clientesState.filters.tipo_cliente === "fisica" ? "selected" : ""}>Pessoa fisica</option><option value="juridica" ${clientesState.filters.tipo_cliente === "juridica" ? "selected" : ""}>Pessoa juridica</option></select></div>
                  <div><label class="form-label">Status</label><select class="form-select" name="status"><option value="">Todos</option><option value="ativo" ${clientesState.filters.status === "ativo" ? "selected" : ""}>Ativo</option><option value="inativo" ${clientesState.filters.status === "inativo" ? "selected" : ""}>Inativo</option></select></div>
                </form>
              </section>
              <section class="table-card">
                <div class="section-header">
                  <div><p class="section-label text-muted">Listagem</p><h3>Clientes cadastrados</h3></div>
                  ${clientesState.items.length > 4 ? `<button class="btn btn-outline-secondary btn-sm" type="button" id="clientesToggleList">${clientesState.showAll ? "Mostrar menos" : "Mostrar tudo"}</button>` : ""}
                </div>
                ${clientesState.loading && clientesState.items.length ? `<div class="alert alert-light mb-3">Atualizando a listagem de clientes...</div>` : ""}
                ${buildClientesTable(false)}
              </section>
            </div>
          `
      }
    </div>
    ${
      isAdmin
        ? `
          <section class="module-card">
            <div class="section-header"><div><p class="section-label text-muted">Filtros basicos</p><h3>Consulte clientes por nome, contato e perfil</h3></div></div>
            <form id="clienteFilters" class="filter-grid">
              <div><label class="form-label">Nome</label><input class="form-control" name="nome" value="${clientesState.filters.nome}" /></div>
              <div><label class="form-label">Telefone</label><input class="form-control" name="telefone" value="${clientesState.filters.telefone}" /></div>
              <div><label class="form-label">Tipo</label><select class="form-select" name="tipo_cliente"><option value="">Todos</option><option value="fisica" ${clientesState.filters.tipo_cliente === "fisica" ? "selected" : ""}>Pessoa fisica</option><option value="juridica" ${clientesState.filters.tipo_cliente === "juridica" ? "selected" : ""}>Pessoa juridica</option></select></div>
              <div><label class="form-label">Status</label><select class="form-select" name="status"><option value="">Todos</option><option value="ativo" ${clientesState.filters.status === "ativo" ? "selected" : ""}>Ativo</option><option value="inativo" ${clientesState.filters.status === "inativo" ? "selected" : ""}>Inativo</option></select></div>
            </form>
          </section>
          <section class="table-card">
            <div class="section-header">
              <div><p class="section-label text-muted">Listagem</p><h3>Clientes cadastrados</h3></div>
              ${clientesState.items.length > 4 ? `<button class="btn btn-outline-secondary btn-sm" type="button" id="clientesToggleList">${clientesState.showAll ? "Mostrar menos" : "Mostrar tudo"}</button>` : ""}
            </div>
            ${clientesState.loading && clientesState.items.length ? `<div class="alert alert-light mb-3">Atualizando a listagem de clientes...</div>` : ""}
            ${buildClientesTable(true)}
          </section>
        `
        : ""
    }
  `;
}

async function fetchClientes(isAdmin, { preserveScroll = false, preserveFilterFocus = false, silent = false } = {}) {
  clientesState.loading = true;

  if (!silent) {
    renderClientesPage(
      { session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } },
      { preserveScroll, preserveFilterFocus }
    );
  }

  try {
    const response = await api.get("/clientes", {
      nome: clientesState.filters.nome,
      telefone: clientesState.filters.telefone,
      tipo_cliente: clientesState.filters.tipo_cliente,
      ativo: isAdmin ? clientesState.filters.status || undefined : undefined,
    });
    clientesState.items = response.data;
    if (!clientesState.selectedId && clientesState.items.length) {
      clientesState.selectedId = clientesState.items[0].id;
    }
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    clientesState.loading = false;
    clientesState.loaded = true;
    renderClientesPage(
      { session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } },
      { preserveScroll, preserveFilterFocus }
    );
  }
}

async function saveCliente(isAdmin) {
  if (!validateClienteForm()) {
    showAlert("Revise os campos destacados antes de salvar o cliente.", "danger");
    renderClientesPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
    return;
  }

  const payload = {
    tipo_cliente: clientesState.form.tipo_cliente,
    nome: clientesState.form.nome,
    cpf: clientesState.form.tipo_cliente === "fisica" ? clientesState.form.cpf : "",
    cnpj: clientesState.form.tipo_cliente === "juridica" ? clientesState.form.cnpj : "",
    telefone: clientesState.form.telefone,
    endereco: clientesState.form.endereco,
  };

  if (isAdmin) payload.ativo = clientesState.form.ativo;

  try {
    clientesState.saving = true;
    renderClientesPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
    if (clientesState.formMode === "edit" && clientesState.editingId && isAdmin) {
      await api.put(`/clientes/${clientesState.editingId}`, payload);
      clientesState.notice = "Cliente atualizado com sucesso.";
      showAlert("Alteracoes salvas com sucesso.", "success");
      clientesState.resetAfterSavePending = true;
      clientesState.resetCountdown = 1;
    } else {
      await api.post("/clientes", payload);
      clientesState.notice = "Cliente cadastrado com sucesso.";
      showAlert("Novo cliente cadastrado com sucesso.", "success");
      clientesState.resetAfterSavePending = true;
      clientesState.resetCountdown = 1;
    }
    await fetchClientes(isAdmin);

    if (clientesState.resetAfterSavePending) {
      const startCountdown = () => {
        if (clientesState.resetCountdown <= 1) {
          clientesState.resetAfterSavePending = false;
          clientesState.resetCountdown = 0;
          clearResetTimers();
          resetClienteForm("create");
          renderClientesPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
          return;
        }

        clientesState.resetCountdown -= 1;
        renderClientesPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
        clientesState.resetTimeoutId = setTimeout(startCountdown, 1000);
      };

      clearResetTimers();
      renderClientesPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
      clientesState.resetTimeoutId = setTimeout(startCountdown, 1000);
    }
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    clientesState.saving = false;
    renderClientesPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
  }
}

async function toggleClienteStatus(id) {
  const item = clientesState.items.find((cliente) => cliente.id === id);
  if (!item) return;
  if (!window.confirm(item.ativo ? `Deseja realmente inativar ${item.nome}? Ele deixara de aparecer nas operacoes ativas.` : `Deseja reativar ${item.nome} para voltar ao cadastro ativo?`)) return;

  try {
    clientesState.actionId = id;
    renderClientesPage({ session: { user: { tipo_usuario: "admin" } } });
    await api.patch(`/clientes/${id}/status`, { ativo: !item.ativo });
    clientesState.notice = `Status de ${item.nome} atualizado.`;
    showAlert(`Cliente ${item.ativo ? "inativado" : "ativado"} com sucesso.`, "success");
    await fetchClientes(true);
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    clientesState.actionId = null;
  }
}

function bindClientesEvents(isAdmin) {
  document.getElementById("clienteFilters")?.addEventListener("submit", (event) => {
    event.preventDefault();
  });

  document.getElementById("clientesPrimaryAction")?.addEventListener("click", () => {
    resetClienteForm("create");
    renderClientesPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
  });

  document.getElementById("clienteFormReset")?.addEventListener("click", () => {
    resetClienteForm("create");
    renderClientesPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
  });

  document.getElementById("clienteForm")?.addEventListener("change", (event) => {
    if (event.target.name !== "tipo_cliente") {
      return;
    }

    const tipoCliente = String(event.target.value || "fisica");
    clientesState.form = {
      ...clientesState.form,
      tipo_cliente: tipoCliente,
      cpf: tipoCliente === "fisica" ? clientesState.form.cpf : "",
      cnpj: tipoCliente === "juridica" ? clientesState.form.cnpj : "",
    };

    delete clientesState.errors.cpf;
    delete clientesState.errors.cnpj;

    renderClientesPage(
      { session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } },
      { preserveScroll: true }
    );
  });

  document.getElementById("clienteForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    clientesState.form = {
      tipo_cliente: String(formData.get("tipo_cliente") || "fisica"),
      nome: String(formData.get("nome") || "").trim(),
      cpf: formatCpf(formData.get("cpf") || ""),
      cnpj: formatCnpj(formData.get("cnpj") || ""),
      telefone: formatPhone(formData.get("telefone") || ""),
      endereco: String(formData.get("endereco") || "").trim(),
      ativo: isAdmin ? formData.get("ativo") === "on" : true,
    };
    await saveCliente(isAdmin);
  });

  document.getElementById("clienteFilters")?.addEventListener("input", (event) => {
    const formData = new FormData(event.currentTarget);
    clientesState.filters = {
      nome: String(formData.get("nome") || ""),
      telefone: String(formData.get("telefone") || ""),
      tipo_cliente: String(formData.get("tipo_cliente") || ""),
      status: String(formData.get("status") || ""),
    };

    if (clientesState.filterDebounceId) {
      clearTimeout(clientesState.filterDebounceId);
    }

    clientesState.filterDebounceId = setTimeout(() => {
      fetchClientes(isAdmin, { preserveScroll: true, preserveFilterFocus: true, silent: true });
    }, CLIENTES_FILTER_DEBOUNCE_MS);
  });

  document.getElementById("clienteFilters")?.addEventListener("change", async (event) => {
    const formData = new FormData(event.currentTarget);
    clientesState.filters = {
      nome: String(formData.get("nome") || ""),
      telefone: String(formData.get("telefone") || ""),
      tipo_cliente: String(formData.get("tipo_cliente") || ""),
      status: String(formData.get("status") || ""),
    };

    if (clientesState.filterDebounceId) {
      clearTimeout(clientesState.filterDebounceId);
    }

    await fetchClientes(isAdmin, { preserveScroll: true, preserveFilterFocus: true, silent: true });
  });

  document.querySelectorAll("[data-cliente-view]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = Number(button.getAttribute("data-cliente-view"));
      try {
        const response = await api.get(`/clientes/${id}`);
        const idx = clientesState.items.findIndex((item) => item.id === id);
        if (idx >= 0) clientesState.items[idx] = response.data;
        clientesState.selectedId = id;
        renderClientesPage({ session: { user: { tipo_usuario: "admin" } } });
      } catch (error) {
        showAlert(getErrorMessage(error), "danger");
      }
    });
  });

  document.querySelectorAll("[data-cliente-edit]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = Number(button.getAttribute("data-cliente-edit"));
      try {
        const response = await api.get(`/clientes/${id}`);
        clientesState.selectedId = id;
        resetClienteForm("edit", response.data);
        renderClientesPage({ session: { user: { tipo_usuario: "admin" } } });
      } catch (error) {
        showAlert(getErrorMessage(error), "danger");
      }
    });
  });

  document.querySelectorAll("[data-cliente-toggle]").forEach((button) => {
    button.addEventListener("click", async () => {
      await toggleClienteStatus(Number(button.getAttribute("data-cliente-toggle")));
    });
  });

  document.querySelectorAll("[data-cliente-new]").forEach((button) => {
    button.addEventListener("click", () => {
      resetClienteForm("create");
      renderClientesPage({ session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } });
    });
  });

  document.getElementById("clientesToggleList")?.addEventListener("click", () => {
    clientesState.showAll = !clientesState.showAll;
    renderClientesPage(
      { session: { user: { tipo_usuario: isAdmin ? "admin" : "funcionario" } } },
      { preserveScroll: true }
    );
  });

  attachPhoneMask(document);
  attachCpfMask(document);
  attachCnpjMask(document);
}

export function renderClientesPage({ session }, { preserveScroll = false, preserveFilterFocus = false } = {}) {
  const isAdmin = session?.user?.tipo_usuario === "admin";
  const scrollY = preserveScroll ? window.scrollY : 0;
  const focusState = preserveFilterFocus ? getFocusedFilterState() : null;

  renderView({
    eyebrow: "Relacionamento",
    title: "Clientes",
    description: "Cadastre, consulte e acompanhe clientes PF e PJ com regras visuais coerentes para cada perfil de acesso.",
    metrics: getMetrics(isAdmin),
    actions: [],
    content: renderClientesContent(isAdmin),
  });

  bindClientesEvents(isAdmin);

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

  if (!clientesState.loaded && !clientesState.loading) {
    fetchClientes(isAdmin);
  }
}
