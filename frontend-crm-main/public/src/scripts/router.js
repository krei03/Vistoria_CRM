import { renderLoginPage } from "../pages/login.js";
import { renderDashboardPage } from "../pages/dashboard.js";
import { renderClientesPage } from "../pages/clientes.js";
import { renderServicosPage } from "../pages/servicos.js";
import { renderVendasPage } from "../pages/vendas.js";
import { renderDespesasPage } from "../pages/despesas.js";
import { renderUsuariosPage } from "../pages/usuarios.js";
import { renderFechamentoPage } from "../pages/fechamento.js";
import { setActiveLink } from "./ui.js";

export const routes = {
  login: { name: "login", render: renderLoginPage, public: true },
  dashboard: { name: "dashboard", render: renderDashboardPage, roles: ["admin"] },
  clientes: { name: "clientes", render: renderClientesPage, roles: ["admin", "funcionario"] },
  servicos: { name: "servicos", render: renderServicosPage, roles: ["admin"] },
  vendas: { name: "vendas", render: renderVendasPage, roles: ["admin", "funcionario"] },
  despesas: { name: "despesas", render: renderDespesasPage, roles: ["admin"] },
  fechamento: { name: "fechamento", render: renderFechamentoPage, roles: ["admin"] },
  usuarios: { name: "usuarios", render: renderUsuariosPage, roles: ["admin"] },
};

export function resolveRoute(hash = "#login") {
  const routeName = hash.replace("#", "") || "login";
  return routes[routeName] || routes.login;
}

export function renderRoute(routeName, context) {
  const route = routes[routeName] || routes.login;
  setActiveLink(route.name);
  route.render(context);
}
