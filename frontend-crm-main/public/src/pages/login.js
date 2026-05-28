import { renderView } from "../scripts/ui.js";

export function renderLoginPage() {
  renderView({
    eyebrow: "Acesso",
    title: "Login administrativo",
    description:
      "Entre com suas credenciais para acessar a operacao de vistoria, vendas, clientes e financeiro.",
    metrics: [],
    actions: [],
    content: `
      <div class="login-shell">
        <section class="login-hero module-card">
          <p class="section-label text-white-50">Ambiente de operacao</p>
          <h3 class="display-6 fw-semibold mb-3">Controle sua vistoria com rapidez, organizacao e precisao.</h3>
          <p class="mb-4">
            Acesse seu painel e acompanhe clientes, servicos, vendas e financeiro em tempo real.
          </p>
          <div class="pill-row mb-4">
            <span class="status-pill success">Acesso seguro</span>
            <span class="status-pill">Sistema rapido e intuitivo</span>
            <span class="status-pill">Informacoes atualizadas em tempo real</span>
          </div>
          <ul>
            <li>Dashboard com visao geral do seu negocio</li>
            <li>Controle completo de clientes e servicos</li>
            <li>Gestao financeira com acompanhamento em tempo real</li>
          </ul>
        </section>

        <section class="module-card login-form-card">
          <div class="section-header">
            <div>
              <p class="section-label text-muted">Autenticacao</p>
              <h3>Entre no sistema</h3>
            </div>
          </div>

          <div class="alert alert-danger d-none mb-4" role="alert" id="loginErrorMessage"></div>

          <form data-login-form class="form-grid login-form-grid">
            <div class="login-field-block">
              <label class="form-label">Email</label>
              <input
                class="form-control form-control-lg"
                name="email"
                type="email"
                placeholder="admin@vistoria.com"
                autocomplete="email"
              />
            </div>
            <div class="login-field-block">
              <label class="form-label">Senha</label>
              <input
                class="form-control form-control-lg"
                name="senha"
                type="password"
                placeholder="Digite sua senha"
                autocomplete="current-password"
              />
            </div>
            <div class="col-12 d-grid login-submit-row">
              <button class="btn btn-primary btn-lg login-submit-button" type="submit" id="loginSubmitButton">
                <span class="login-submit-default">
                  <i class="bi bi-box-arrow-in-right me-2"></i>Entrar
                </span>
                <span class="login-submit-loading d-none">
                  <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                  Entrando...
                </span>
              </button>
            </div>
          </form>
        </section>
      </div>
    `,
  });
}
