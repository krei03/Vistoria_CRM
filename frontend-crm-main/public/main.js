import { resolveRoute, renderRoute } from "./src/scripts/router.js";
import { ensureRouteAccess } from "./src/scripts/middlewares/auth.js";
import { login, logout, restoreSession, getCurrentSession, refreshProfile } from "./src/scripts/utils/session.js";
import { setAppShellState, showAlert, hideAlert, bindGlobalUi, setAuthUiState } from "./src/scripts/ui.js";

const sidebarToggles = document.querySelectorAll("[data-sidebar-toggle]");
const themeToggles = document.querySelectorAll("[data-theme-toggle]");
const mobileNavClosers = document.querySelectorAll("[data-mobile-nav-close]");
const THEME_STORAGE_KEY = "vistoria-theme";
const mobileLayoutQuery = window.matchMedia("(max-width: 991.98px)");

const appShellState = {
  sidebarCollapsed: false,
  mobileNavOpen: false,
};

function isMobileLayout() {
  return mobileLayoutQuery.matches;
}

function syncAppShellState() {
  setAppShellState({
    sidebarCollapsed: !isMobileLayout() && appShellState.sidebarCollapsed,
    mobileNavOpen: isMobileLayout() && appShellState.mobileNavOpen,
    mobileMode: isMobileLayout(),
  });
}

function syncSidebarToggleState() {
  const collapsed = !isMobileLayout() && appShellState.sidebarCollapsed;
  const mobileOpen = isMobileLayout() && appShellState.mobileNavOpen;

  sidebarToggles.forEach((toggle) => {
    const label = isMobileLayout()
      ? mobileOpen
        ? "Fechar menu"
        : "Abrir menu"
      : collapsed
        ? "Expandir menu lateral"
        : "Minimizar menu lateral";

    toggle.setAttribute("aria-label", label);
    toggle.setAttribute("title", label);

    const icon = toggle.querySelector("i");
    if (icon) {
      icon.className = isMobileLayout()
        ? mobileOpen
          ? "bi bi-x-lg"
          : "bi bi-list"
        : collapsed
          ? "bi bi-layout-sidebar"
          : "bi bi-layout-sidebar-inset";
    }
  });
}

function getStoredTheme() {
  return localStorage.getItem(THEME_STORAGE_KEY) || "light";
}

function applyTheme(theme) {
  document.body.setAttribute("data-theme", theme === "dark" ? "dark" : "light");
}

function syncThemeToggleState() {
  const isDark = document.body.getAttribute("data-theme") === "dark";

  themeToggles.forEach((toggle) => {
    toggle.setAttribute(
      "aria-label",
      isDark ? "Ativar modo claro" : "Ativar modo escuro"
    );
    toggle.setAttribute(
      "title",
      isDark ? "Ativar modo claro" : "Ativar modo escuro"
    );

    const icon = toggle.querySelector("i");
    if (icon) {
      icon.className = isDark ? "bi bi-sun" : "bi bi-moon-stars";
    }

    const label = toggle.querySelector("span");
    if (label) {
      label.textContent = isDark ? "Modo claro" : "Modo escuro";
    }
  });
}

function navigateTo(routeName) {
  window.location.hash = `#${routeName}`;
}

function getDefaultRouteForUser(session) {
  if (session?.user?.tipo_usuario === "admin") {
    return "dashboard";
  }

  if (session?.user?.tipo_usuario === "funcionario") {
    return "clientes";
  }

  return "login";
}

function setLoginLoadingState(isLoading) {
  const button = document.getElementById("loginSubmitButton");
  const defaultContent = button?.querySelector(".login-submit-default");
  const loadingContent = button?.querySelector(".login-submit-loading");
  const form = document.querySelector("[data-login-form]");

  if (!button || !defaultContent || !loadingContent || !form) {
    return;
  }

  button.disabled = isLoading;
  defaultContent.classList.toggle("d-none", isLoading);
  loadingContent.classList.toggle("d-none", !isLoading);

  form.querySelectorAll("input").forEach((input) => {
    input.disabled = isLoading;
  });
}

function setLoginError(message = "") {
  const container = document.getElementById("loginErrorMessage");

  if (!container) {
    return;
  }

  container.textContent = message;
  container.classList.toggle("d-none", !message);
}

function handleRouteChange() {
  const requestedRoute = resolveRoute(window.location.hash);
  const nextRoute = ensureRouteAccess(requestedRoute, getCurrentSession());

  if (nextRoute !== requestedRoute.name) {
    navigateTo(nextRoute);
    return;
  }

  renderRoute(requestedRoute.name, {
    onNavigate: navigateTo,
    session: getCurrentSession(),
  });

  if (isMobileLayout() && appShellState.mobileNavOpen) {
    appShellState.mobileNavOpen = false;
    syncAppShellState();
    syncSidebarToggleState();
  }
}

async function handleLoginSubmit(event) {
  const form = event.target.closest("[data-login-form]");

  if (!form) {
    return;
  }

  event.preventDefault();

  const formData = new FormData(form);
  const email = String(formData.get("email") || "").trim();
  const senha = String(formData.get("senha") || "").trim();

  setLoginError("");
  setLoginLoadingState(true);

  try {
    const session = await login({ email, senha });
    setAuthUiState(session);
    hideAlert();
    showAlert("Login realizado com sucesso.", "success");
    navigateTo(getDefaultRouteForUser(session));
  } catch (error) {
    const message = error.message || "Nao foi possivel realizar o login.";
    setLoginError(message);
    showAlert(message, "danger");
  } finally {
    setLoginLoadingState(false);
  }
}

function handleClick(event) {
  const themeToggle = event.target.closest("[data-theme-toggle]");

  if (themeToggle) {
    const nextTheme = document.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    applyTheme(nextTheme);
    syncThemeToggleState();
    return;
  }

  const logoutTrigger = event.target.closest("[data-logout]");

  if (logoutTrigger) {
    logout();
    setAuthUiState(getCurrentSession());
    hideAlert();
    appShellState.mobileNavOpen = false;
    syncAppShellState();
    syncSidebarToggleState();
    navigateTo("login");
    return;
  }

  const routeTrigger = event.target.closest("[data-route]");

  if (routeTrigger && isMobileLayout() && appShellState.mobileNavOpen) {
    appShellState.mobileNavOpen = false;
    syncAppShellState();
    syncSidebarToggleState();
  }

  const demoAccess = event.target.closest("[data-demo-access]");

  if (!demoAccess) {
    return;
  }

  const role = demoAccess.getAttribute("data-demo-access");
  const form = document.querySelector("[data-login-form]");

  if (!form) {
    return;
  }

  form.email.value = role === "admin" ? "admin@vistoria.com" : "carlos.lima@vistoria.com";
  form.senha.value = role === "admin" ? "admin123" : "func123";
  setLoginError("");
  showAlert("Credenciais de demonstracao preenchidas.", "info");
}

async function initializeApp() {
  restoreSession();
  await refreshProfile();
  bindGlobalUi();
  applyTheme(getStoredTheme());
  syncAppShellState();
  syncThemeToggleState();
  syncSidebarToggleState();
  setAuthUiState(getCurrentSession());

  sidebarToggles.forEach((toggle) => {
    toggle.addEventListener("click", () => {
      if (isMobileLayout()) {
        appShellState.mobileNavOpen = !appShellState.mobileNavOpen;
      } else {
        appShellState.sidebarCollapsed = !appShellState.sidebarCollapsed;
      }
      syncAppShellState();
      syncSidebarToggleState();
    });
  });

  mobileNavClosers.forEach((trigger) => {
    trigger.addEventListener("click", () => {
      appShellState.mobileNavOpen = false;
      syncAppShellState();
      syncSidebarToggleState();
    });
  });

  const handleViewportChange = () => {
    if (!isMobileLayout()) {
      appShellState.mobileNavOpen = false;
    }
    syncAppShellState();
    syncSidebarToggleState();
  };

  if (typeof mobileLayoutQuery.addEventListener === "function") {
    mobileLayoutQuery.addEventListener("change", handleViewportChange);
  } else {
    mobileLayoutQuery.addListener(handleViewportChange);
  }

  window.addEventListener("hashchange", handleRouteChange);
  document.addEventListener("submit", handleLoginSubmit);
  document.addEventListener("click", handleClick);

  if (!window.location.hash) {
    navigateTo(getCurrentSession() ? getDefaultRouteForUser(getCurrentSession()) : "login");
    return;
  }

  handleRouteChange();
}

initializeApp();
