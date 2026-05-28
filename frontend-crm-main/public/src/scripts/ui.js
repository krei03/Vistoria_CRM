const alertsContainer = document.getElementById("alerts");
const pageTitle = document.getElementById("pageTitle");
const pageDescription = document.getElementById("pageDescription");
const pageEyebrow = document.getElementById("pageEyebrow");
const pageActions = document.getElementById("pageActions");
const pageMetrics = document.getElementById("pageMetrics");
const pageContent = document.getElementById("pageContent");
const currentUserName = document.getElementById("currentUserName");
const currentUserRole = document.getElementById("currentUserRole");
const sidebarContent = document.getElementById("sidebarContent");

const ALERT_ICONS = {
  success: "bi-check-circle-fill",
  danger: "bi-exclamation-octagon-fill",
  warning: "bi-exclamation-triangle-fill",
  info: "bi-info-circle-fill",
};

function getProfileLabel(profile) {
  if (profile === "admin") {
    return "Admin";
  }

  if (profile === "funcionario") {
    return "Funcionario";
  }

  return "Sem acesso";
}

const SIDEBAR_PUBLIC = `
  <nav class="sidebar-nav">
    <a href="#login" class="sidebar-link" data-route="login" title="Login" aria-label="Login">
      <i class="bi bi-box-arrow-in-right"></i><span>Login</span>
    </a>
  </nav>
`;

const SIDEBAR_ADMIN = `
  <nav class="sidebar-nav">
    <a href="#dashboard" class="sidebar-link" data-route="dashboard" title="Dashboard" aria-label="Dashboard">
      <i class="bi bi-speedometer2"></i><span>Dashboard</span>
    </a>
    <a href="#clientes" class="sidebar-link" data-route="clientes" title="Clientes" aria-label="Clientes">
      <i class="bi bi-people"></i><span>Clientes</span>
    </a>
    <a href="#servicos" class="sidebar-link" data-route="servicos" title="Servicos" aria-label="Servicos">
      <i class="bi bi-tools"></i><span>Servicos</span>
    </a>
    <a href="#vendas" class="sidebar-link" data-route="vendas" title="Vendas" aria-label="Vendas">
      <i class="bi bi-cash-coin"></i><span>Vendas</span>
    </a>
    <a href="#despesas" class="sidebar-link" data-route="despesas" title="Despesas" aria-label="Despesas">
      <i class="bi bi-receipt-cutoff"></i><span>Despesas</span>
    </a>
    <a href="#fechamento" class="sidebar-link" data-route="fechamento" title="Fechamento mensal" aria-label="Fechamento mensal">
      <i class="bi bi-journal-text"></i><span>Fechamento mensal</span>
    </a>
    <a href="#usuarios" class="sidebar-link" data-route="usuarios" title="Usuarios" aria-label="Usuarios">
      <i class="bi bi-person-gear"></i><span>Usuarios</span>
    </a>
    <button class="sidebar-link sidebar-action" type="button" data-logout title="Logout" aria-label="Logout">
      <i class="bi bi-box-arrow-right"></i><span>Logout</span>
    </button>
  </nav>
`;

const SIDEBAR_FUNCIONARIO = `
  <nav class="sidebar-nav">
    <a href="#clientes" class="sidebar-link" data-route="clientes" title="Clientes" aria-label="Clientes">
      <i class="bi bi-people"></i><span>Clientes</span>
    </a>
    <a href="#vendas" class="sidebar-link" data-route="vendas" title="Vendas" aria-label="Vendas">
      <i class="bi bi-cash-coin"></i><span>Vendas</span>
    </a>
    <button class="sidebar-link sidebar-action" type="button" data-logout title="Logout" aria-label="Logout">
      <i class="bi bi-box-arrow-right"></i><span>Logout</span>
    </button>
  </nav>
`;

export function showAlert(message, type = "info") {
  const icon = ALERT_ICONS[type] || ALERT_ICONS.info;

  alertsContainer.innerHTML = `
    <div class="alert alert-${type} alert-dismissible fade show shadow-sm" role="alert">
      <div class="d-flex align-items-start gap-2">
        <i class="bi ${icon} mt-1"></i>
        <div>${message}</div>
      </div>
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fechar"></button>
    </div>
  `;
}

export function hideAlert() {
  alertsContainer.innerHTML = "";
}

export function setActiveLink(routeName) {
  document.querySelectorAll("[data-route]").forEach((link) => {
    link.classList.toggle("active", link.dataset.route === routeName);
  });
}

export function setAppShellState({ sidebarCollapsed, mobileNavOpen, mobileMode }) {
  document.body.classList.toggle("sidebar-collapsed", Boolean(sidebarCollapsed));
  document.body.classList.toggle("mobile-nav-open", Boolean(mobileNavOpen));
  document.body.classList.toggle("mobile-shell", Boolean(mobileMode));
}

export function setAuthUiState(session) {
  if (!session?.user) {
    document.body.classList.add("auth-guest");
    document.body.classList.remove("auth-user");
    if (currentUserName) {
      currentUserName.textContent = "Visitante";
    }
    if (currentUserRole) {
      currentUserRole.textContent = getProfileLabel();
    }
    renderSidebar(null);
    return;
  }

  document.body.classList.add("auth-user");
  document.body.classList.remove("auth-guest");
  if (currentUserName) {
    currentUserName.textContent = session.user.nome;
  }
  if (currentUserRole) {
    currentUserRole.textContent = getProfileLabel(session.user.tipo_usuario);
  }
  renderSidebar(session.user.tipo_usuario);
}

export function renderSidebar(profile) {
  if (!profile) {
    sidebarContent.innerHTML = SIDEBAR_PUBLIC;
    return;
  }

  if (profile === "admin") {
    sidebarContent.innerHTML = SIDEBAR_ADMIN;
    return;
  }

  sidebarContent.innerHTML = SIDEBAR_FUNCIONARIO;
}

export function renderMetrics(metrics = []) {
  pageMetrics.innerHTML = metrics
    .map(
      (metric) => `
        <div class="col-12 col-md-6 col-xl-3">
          <article class="metric-card card h-100">
            <div class="card-body">
              <div>
                <p class="metric-label">${metric.label}</p>
                <h3 class="metric-value">${metric.value}</h3>
                ${metric.helper ? `<small class="text-muted">${metric.helper}</small>` : ""}
              </div>
              <div class="metric-icon">
                <i class="bi ${metric.icon}"></i>
              </div>
            </div>
          </article>
        </div>
      `
    )
    .join("");
}

export function setPageActions(actions = []) {
  pageActions.innerHTML = actions
    .map(
      (action) => `
        <button
          class="btn ${action.variant || "btn-outline-secondary"}"
          type="button"
          ${action.id ? `id="${action.id}"` : ""}
          ${action.dataAction ? `data-action="${action.dataAction}"` : ""}
        >
          ${action.icon ? `<i class="bi ${action.icon} me-2"></i>` : ""}
          ${action.label}
        </button>
      `
    )
    .join("");
}

export function renderView({ eyebrow, title, description, metrics = [], actions = [], content }) {
  pageEyebrow.textContent = eyebrow;
  pageTitle.textContent = title;
  pageDescription.textContent = description;
  setPageActions(actions);
  renderMetrics(metrics);
  pageContent.innerHTML = content;
}

export function bindGlobalUi() {
  document.querySelectorAll("[data-route]").forEach((link) => {
    link.setAttribute("role", "button");
  });
}
