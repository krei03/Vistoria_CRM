import { api, getErrorMessage } from "../scripts/api.js";
import { renderView, showAlert } from "../scripts/ui.js";
import { attachPhoneMask, formatPhone } from "../scripts/utils/phone.js";

const usersState = {
  items: [],
  loading: false,
  loaded: false,
  saving: false,
  resetAfterSavePending: false,
  resetCountdown: 0,
  resetTimeoutId: null,
  actionUserId: null,
  filters: { nome: "", email: "", telefone: "", tipo_usuario: "", status: "" },
  formMode: "create",
  editingUserId: null,
  selectedUserId: null,
  form: {
    nome: "",
    email: "",
    telefone: "",
    senha: "",
    confirmarSenha: "",
    tipo_usuario: "funcionario",
    ativo: true,
  },
  errors: {},
  notice: "",
};

function clearResetTimers() {
  if (usersState.resetTimeoutId) {
    clearTimeout(usersState.resetTimeoutId);
    usersState.resetTimeoutId = null;
  }
}

function hasActiveFilters() {
  return Object.values(usersState.filters).some((value) => String(value || "").trim());
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString("pt-BR") : "-";
}

function resetForm(mode = "create", user = null, { clearNotice = true } = {}) {
  usersState.formMode = mode;
  usersState.editingUserId = user?.id || null;
  usersState.errors = {};
  if (clearNotice) {
    usersState.notice = "";
  }
  usersState.form = user
    ? {
        nome: user.nome || "",
        email: user.email || "",
        telefone: user.telefone || "",
        senha: "",
        confirmarSenha: "",
        tipo_usuario: user.tipo_usuario || "funcionario",
        ativo: Boolean(user.ativo),
      }
    : {
        nome: "",
        email: "",
        telefone: "",
        senha: "",
        confirmarSenha: "",
        tipo_usuario: "funcionario",
        ativo: true,
      };
}

function getSelectedUser() {
  return usersState.items.find((user) => user.id === usersState.selectedUserId) || null;
}

function getMetrics() {
  const activeUsers = usersState.items.filter((user) => user.ativo).length;
  const admins = usersState.items.filter((user) => user.tipo_usuario === "admin").length;
  const activeAdmins = usersState.items.filter((user) => user.tipo_usuario === "admin" && user.ativo).length;

  return [
    { label: "Usuarios ativos", value: String(activeUsers), helper: `${usersState.items.length} cadastrados`, icon: "bi-person-check" },
    { label: "Admins", value: String(admins), helper: `${activeAdmins} ativos`, icon: "bi-shield-lock" },
    { label: "Funcionarios", value: String(usersState.items.filter((user) => user.tipo_usuario === "funcionario").length), helper: "Equipe operacional", icon: "bi-person-workspace" },
    { label: "Ultimo admin ativo", value: activeAdmins > 1 ? "Seguro" : "Protegido", helper: "Regra validada no backend", icon: "bi-key" },
  ];
}

function getValidationMessage(field) {
  return usersState.errors[field]
    ? `<div class="invalid-feedback d-block">${usersState.errors[field]}</div>`
    : "";
}

function validateForm() {
  const errors = {};
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!usersState.form.nome.trim()) {
    errors.nome = "Nome completo e obrigatorio.";
  }

  if (!usersState.form.email.trim() || !emailRegex.test(usersState.form.email)) {
    errors.email = "Informe um email valido.";
  }

  if (!usersState.form.telefone.trim()) {
    errors.telefone = "Telefone e obrigatorio.";
  }

  if ((usersState.formMode === "create" || usersState.form.senha) && usersState.form.senha.length < 6) {
    errors.senha = "A senha deve ter no minimo 6 caracteres.";
  }

  if ((usersState.formMode === "create" || usersState.form.senha) && usersState.form.confirmarSenha !== usersState.form.senha) {
    errors.confirmarSenha = "A confirmacao deve ser igual a senha.";
  }

  if (!["admin", "funcionario"].includes(usersState.form.tipo_usuario)) {
    errors.tipo_usuario = "Selecione um tipo de usuario permitido.";
  }

  usersState.errors = errors;
  return Object.keys(errors).length === 0;
}

function buildUsersTable() {
  if (usersState.loading && !usersState.items.length) {
    return `<div class="empty-state"><div class="spinner-border text-primary mb-3"></div><p class="mb-0">Carregando usuarios...</p></div>`;
  }

  if (!usersState.items.length) {
    return `
      <div class="empty-state">
        <i class="bi bi-people fs-1 d-block mb-3"></i>
        <h4 class="h5">${hasActiveFilters() ? "Nenhum usuario encontrado com os filtros atuais" : "Nenhum usuario encontrado"}</h4>
        <p class="mb-3">${hasActiveFilters() ? "Ajuste os filtros para ampliar a busca ou cadastre um novo usuario." : "Cadastre o primeiro usuario para iniciar o sistema."}</p>
        <button class="btn btn-primary" type="button" data-users-new>
          <i class="bi bi-person-plus me-2"></i>Cadastrar primeiro usuario
        </button>
      </div>
    `;
  }

  return `
    <div class="table-responsive">
      <table class="table align-middle">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Email</th>
            <th>Telefone</th>
            <th>Tipo</th>
            <th>Status</th>
            <th>Data de criacao</th>
            <th>Acoes</th>
          </tr>
        </thead>
        <tbody>
          ${usersState.items
            .map(
              (user) => `
                <tr>
                  <td>${user.nome}</td>
                  <td>${user.email}</td>
                  <td>${user.telefone || "-"}</td>
                  <td><span class="badge rounded-pill ${user.tipo_usuario === "admin" ? "text-bg-dark" : "text-bg-secondary"}">${user.tipo_usuario}</span></td>
                  <td><span class="badge rounded-pill ${user.ativo ? "text-bg-success" : "text-bg-danger"}">${user.ativo ? "Ativo" : "Inativo"}</span></td>
                  <td>${formatDate(user.created_at)}</td>
                  <td>
                    <div class="d-flex gap-2 flex-wrap">
                      <button class="btn btn-sm btn-outline-secondary" type="button" data-user-view="${user.id}" title="Visualizar detalhes" ${usersState.loading || usersState.saving ? "disabled" : ""}><i class="bi bi-eye"></i></button>
                      <button class="btn btn-sm btn-outline-primary" type="button" data-user-edit="${user.id}" title="Editar" ${usersState.loading || usersState.saving ? "disabled" : ""}><i class="bi bi-pencil-square"></i></button>
                      <button class="btn btn-sm ${user.ativo ? "btn-outline-danger" : "btn-outline-success"}" type="button" data-user-toggle="${user.id}" title="${user.ativo ? "Inativar" : "Ativar"}" ${usersState.actionUserId === user.id ? "disabled" : ""}>${usersState.actionUserId === user.id ? '<span class="spinner-border spinner-border-sm"></span>' : `<i class="bi ${user.ativo ? "bi-person-dash" : "bi-person-check"}"></i>`}</button>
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

function renderDetailsCard() {
  const user = getSelectedUser();

  if (!user) {
    return `<section class="module-card"><div class="empty-state"><i class="bi bi-person-vcard fs-1 d-block mb-3"></i><p class="mb-0">Selecione um usuario para visualizar os detalhes.</p></div></section>`;
  }

  return `
    <section class="module-card">
      <div class="section-header"><div><p class="section-label text-muted">Detalhes</p><h3>${user.nome}</h3></div></div>
      <div class="kpi-list">
        <div class="kpi-row"><span>Email</span><strong>${user.email}</strong></div>
        <div class="kpi-row"><span>Telefone</span><strong>${user.telefone || "-"}</strong></div>
        <div class="kpi-row"><span>Tipo</span><strong>${user.tipo_usuario}</strong></div>
        <div class="kpi-row"><span>Status</span><strong>${user.ativo ? "Ativo" : "Inativo"}</strong></div>
        <div class="kpi-row"><span>Criado em</span><strong>${formatDate(user.created_at)}</strong></div>
      </div>
    </section>
  `;
}

function renderUsersPageContent() {
  const saveButtonDisabled = usersState.saving || usersState.resetAfterSavePending;
  const saveButtonLabel = usersState.saving
    ? '<span class="spinner-border spinner-border-sm me-2"></span>Salvando...'
    : usersState.resetAfterSavePending
      ? `<span class="spinner-border spinner-border-sm me-2"></span>Salvar em ${usersState.resetCountdown}s`
      : `<i class="bi bi-floppy me-2"></i>${usersState.formMode === "create" ? "Salvar usuario" : "Salvar alteracoes"}`;

  return `
    <div class="module-grid">
      <section class="module-card">
        <div class="section-header"><div><p class="section-label text-muted">${usersState.formMode === "create" ? "Cadastro" : "Edicao"}</p><h3>${usersState.formMode === "create" ? "Novo usuario" : "Editar usuario"}</h3></div></div>
        ${usersState.notice ? `<div class="alert alert-info mb-3">${usersState.notice}</div>` : ""}
        ${usersState.saving ? `<div class="alert alert-light mb-3">Salvando dados do usuario...</div>` : ""}
        ${usersState.resetAfterSavePending ? `<div class="alert alert-success mb-3">Usuario cadastrado com sucesso. O formulario sera liberado automaticamente em <strong>${usersState.resetCountdown} segundo${usersState.resetCountdown === 1 ? "" : "s"}</strong>.</div>` : ""}
        <form id="userForm" class="form-grid">
          <div class="col-12"><label class="form-label">Nome completo</label><input class="form-control ${usersState.errors.nome ? "is-invalid" : ""}" name="nome" value="${usersState.form.nome}" />${getValidationMessage("nome")}</div>
          <div><label class="form-label">Email</label><input class="form-control ${usersState.errors.email ? "is-invalid" : ""}" name="email" type="email" value="${usersState.form.email}" />${getValidationMessage("email")}</div>
          <div><label class="form-label">Telefone</label><input class="form-control ${usersState.errors.telefone ? "is-invalid" : ""}" name="telefone" value="${usersState.form.telefone}" inputmode="numeric" autocomplete="tel" maxlength="15" />${getValidationMessage("telefone")}</div>
          <div><label class="form-label">Senha</label><input class="form-control ${usersState.errors.senha ? "is-invalid" : ""}" name="senha" type="password" placeholder="${usersState.formMode === "edit" ? "Preencha para alterar" : "Minimo de 6 caracteres"}" />${getValidationMessage("senha")}</div>
          <div><label class="form-label">Confirmar senha</label><input class="form-control ${usersState.errors.confirmarSenha ? "is-invalid" : ""}" name="confirmarSenha" type="password" />${getValidationMessage("confirmarSenha")}</div>
          <div><label class="form-label">Tipo de usuario</label><select class="form-select ${usersState.errors.tipo_usuario ? "is-invalid" : ""}" name="tipo_usuario"><option value="admin" ${usersState.form.tipo_usuario === "admin" ? "selected" : ""}>admin</option><option value="funcionario" ${usersState.form.tipo_usuario === "funcionario" ? "selected" : ""}>funcionario</option></select>${getValidationMessage("tipo_usuario")}</div>
          <div class="col-12"><div class="form-check form-switch mt-2"><input class="form-check-input" type="checkbox" role="switch" id="userStatusSwitch" name="ativo" ${usersState.form.ativo ? "checked" : ""} /><label class="form-check-label" for="userStatusSwitch">Usuario ativo</label></div></div>
          <div class="col-12 d-flex gap-2"><button class="btn btn-primary" type="submit" ${saveButtonDisabled ? "disabled" : ""}>${saveButtonLabel}</button><button class="btn btn-outline-secondary" type="button" id="userFormReset" ${saveButtonDisabled ? "disabled" : ""}><i class="bi bi-arrow-counterclockwise me-2"></i>Limpar</button></div>
        </form>
      </section>
      ${renderDetailsCard()}
    </div>
    <section class="module-card">
      <div class="section-header"><div><p class="section-label text-muted">Filtros</p><h3>Busque por nome, contato e perfil</h3></div></div>
      <form id="userFilters" class="filter-grid filter-grid-4">
        <div><label class="form-label">Nome</label><input class="form-control" name="nome" value="${usersState.filters.nome}" /></div>
        <div><label class="form-label">Email</label><input class="form-control" name="email" value="${usersState.filters.email}" /></div>
        <div><label class="form-label">Telefone</label><input class="form-control" name="telefone" value="${usersState.filters.telefone}" /></div>
        <div><label class="form-label">Tipo de usuario</label><select class="form-select" name="tipo_usuario"><option value="">Todos</option><option value="admin" ${usersState.filters.tipo_usuario === "admin" ? "selected" : ""}>admin</option><option value="funcionario" ${usersState.filters.tipo_usuario === "funcionario" ? "selected" : ""}>funcionario</option></select></div>
        <div><label class="form-label">Status</label><select class="form-select" name="status"><option value="">Todos</option><option value="ativo" ${usersState.filters.status === "ativo" ? "selected" : ""}>Ativo</option><option value="inativo" ${usersState.filters.status === "inativo" ? "selected" : ""}>Inativo</option></select></div>
      </form>
    </section>
    <section class="table-card">
      <div class="section-header"><div><p class="section-label text-muted">Listagem</p><h3>Usuarios cadastrados</h3></div></div>
      ${usersState.loading && usersState.items.length ? `<div class="alert alert-light mb-3">Atualizando a listagem de usuarios...</div>` : ""}
      ${buildUsersTable()}
    </section>
  `;
}

async function fetchUsers() {
  usersState.loading = true;
  renderUsuariosPage();
  try {
    const response = await api.get("/usuarios", {
      nome: usersState.filters.nome,
      email: usersState.filters.email,
      telefone: usersState.filters.telefone,
      tipo_usuario: usersState.filters.tipo_usuario,
      ativo: usersState.filters.status || undefined,
    });
    usersState.items = response.data;
    if (!usersState.selectedUserId && usersState.items.length) {
      usersState.selectedUserId = usersState.items[0].id;
    }
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    usersState.loading = false;
    usersState.loaded = true;
    renderUsuariosPage();
  }
}

async function saveUser() {
  if (!validateForm()) {
    showAlert("Revise os campos destacados antes de salvar.", "danger");
    renderUsuariosPage();
    return;
  }

  const payload = {
    nome: usersState.form.nome,
    email: usersState.form.email,
    telefone: usersState.form.telefone,
    tipo_usuario: usersState.form.tipo_usuario,
    ativo: usersState.form.ativo,
  };

  if (usersState.form.senha) {
    payload.senha = usersState.form.senha;
  }

  try {
    usersState.saving = true;
    renderUsuariosPage();
    if (usersState.formMode === "edit" && usersState.editingUserId) {
      await api.put(`/usuarios/${usersState.editingUserId}`, payload);
      usersState.notice = "Usuario atualizado com sucesso.";
      showAlert("Alteracoes salvas com sucesso.", "success");
      usersState.resetAfterSavePending = true;
      usersState.resetCountdown = 1;
    } else {
      await api.post("/usuarios", { ...payload, senha: usersState.form.senha });
      usersState.notice = "Usuario cadastrado com sucesso.";
      usersState.resetAfterSavePending = true;
      usersState.resetCountdown = 1;
      showAlert("Novo usuario criado com sucesso.", "success");

    }
    await fetchUsers();

    const startCountdown = () => {
      if (usersState.resetCountdown <= 1) {
        usersState.resetAfterSavePending = false;
        usersState.resetCountdown = 0;
        clearResetTimers();
        resetForm("create", null, { clearNotice: false });
        renderUsuariosPage();
        return;
      }

      usersState.resetCountdown -= 1;
      renderUsuariosPage();
      usersState.resetTimeoutId = setTimeout(startCountdown, 1000);
    };

    clearResetTimers();
    renderUsuariosPage();
    usersState.resetTimeoutId = setTimeout(startCountdown, 1000);
  } catch (error) {
    showAlert(getErrorMessage(error), "danger");
  } finally {
    usersState.saving = false;
  }
}

async function toggleUserStatus(userId) {
  const user = usersState.items.find((item) => item.id === userId);
  if (!user) return;

  if (
    !window.confirm(
      user.ativo
        ? `Deseja realmente inativar ${user.nome}? Ele perdera acesso ao sistema imediatamente.`
        : `Deseja reativar ${user.nome} para liberar novamente o acesso ao sistema?`
    )
  ) {
    return;
  }

  try {
    usersState.actionUserId = userId;
    renderUsuariosPage();
    await api.patch(`/usuarios/${userId}/status`, { ativo: !user.ativo });
    usersState.notice = `Status de ${user.nome} atualizado.`;
    showAlert(`Usuario ${user.ativo ? "inativado" : "ativado"} com sucesso.`, "success");
    await fetchUsers();
  } catch (error) {
    showAlert(getErrorMessage(error), error.status === 409 ? "warning" : "danger");
  } finally {
    usersState.actionUserId = null;
  }
}

function bindUsersEvents() {
  document.getElementById("userFilters")?.addEventListener("submit", (event) => {
    event.preventDefault();
  });

  document.getElementById("userFormReset")?.addEventListener("click", () => {
    clearResetTimers();
    usersState.resetAfterSavePending = false;
    usersState.resetCountdown = 0;
    resetForm("create");
    renderUsuariosPage();
  });

  document.getElementById("userForm")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    usersState.form = {
      nome: String(formData.get("nome") || "").trim(),
      email: String(formData.get("email") || "").trim(),
      telefone: formatPhone(formData.get("telefone") || ""),
      senha: String(formData.get("senha") || ""),
      confirmarSenha: String(formData.get("confirmarSenha") || ""),
      tipo_usuario: String(formData.get("tipo_usuario") || ""),
      ativo: formData.get("ativo") === "on",
    };
    await saveUser();
  });

  const filtersForm = document.getElementById("userFilters");
  const applyFilters = async (event) => {
    const formData = new FormData(event.currentTarget);
    usersState.filters = {
      nome: String(formData.get("nome") || ""),
      email: String(formData.get("email") || ""),
      telefone: String(formData.get("telefone") || ""),
      tipo_usuario: String(formData.get("tipo_usuario") || ""),
      status: String(formData.get("status") || ""),
    };
    await fetchUsers();
  };

  filtersForm?.addEventListener("input", applyFilters);
  filtersForm?.addEventListener("change", applyFilters);

  document.querySelectorAll("[data-user-view]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = Number(button.getAttribute("data-user-view"));
      try {
        const response = await api.get(`/usuarios/${id}`);
        usersState.selectedUserId = response.data.id;
        const existing = usersState.items.findIndex((item) => item.id === id);
        if (existing >= 0) usersState.items[existing] = response.data;
        renderUsuariosPage();
      } catch (error) {
        showAlert(getErrorMessage(error), "danger");
      }
    });
  });

  document.querySelectorAll("[data-user-edit]").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = Number(button.getAttribute("data-user-edit"));
      try {
        const response = await api.get(`/usuarios/${id}`);
        usersState.selectedUserId = id;
        resetForm("edit", response.data);
        renderUsuariosPage();
      } catch (error) {
        showAlert(getErrorMessage(error), "danger");
      }
    });
  });

  document.querySelectorAll("[data-user-toggle]").forEach((button) => {
    button.addEventListener("click", async () => {
      await toggleUserStatus(Number(button.getAttribute("data-user-toggle")));
    });
  });

  document.querySelectorAll("[data-users-new]").forEach((button) => {
    button.addEventListener("click", () => {
      resetForm("create");
      renderUsuariosPage();
    });
  });

  attachPhoneMask(document);
}

export function renderUsuariosPage() {
  renderView({
    eyebrow: "Seguranca",
    title: "Usuarios",
    description: "Gerencie contas do sistema, filtre por perfil e status, acompanhe detalhes e proteja o ultimo admin ativo.",
    metrics: getMetrics(),
    actions: [],
    content: renderUsersPageContent(),
  });

  bindUsersEvents();

  if (!usersState.loaded && !usersState.loading) {
    fetchUsers();
  }
}
