import { API_BASE_URL } from "./config.js";
import { clearStoredSession, clearToken, getToken } from "./utils/storage.js";

const LOCAL_DB_KEY = "vistoria-local-db";
const LOCAL_VENDAS_CLEANUP_KEY = "vistoria-vendas-cleanup-v1";
const SEEDED_CLIENTES = [
  {
    nome: "POTENCIAL Veiculos",
    tipo_cliente: "juridica",
    cnpj: "40.394.176/0001-90",
    telefone: "(13) 3395-4900",
    endereco: "Av. Antonio Emmerich, 1599 - Jardim Guassu, Sao Vicente - SP, 11390-001",
  },
  {
    nome: "JH AUTOHAUSS MULTIMARCAS",
    tipo_cliente: "juridica",
    cnpj: "61.689.232/0001-93",
    telefone: "(13) 2138-3001",
    endereco: "Avenida Antonio Emmerich, 1641",
  },
  {
    nome: "SERGIO MOTOS",
    tipo_cliente: "juridica",
    cnpj: "48.827.732/0001-86",
    telefone: "(13) 97822-6017",
    endereco: "Av. Antonio Emmerich, 140 - Vila Valenca, Sao Vicente - SP, 11390-001",
  },
  {
    nome: "Dtk Motors",
    tipo_cliente: "juridica",
    cnpj: "46.071.485/0001-05",
    telefone: "(13) 3329-8929",
    endereco: "Avenida Antonio Emmerick, 175",
  },
  {
    nome: "Guedes Motos",
    tipo_cliente: "juridica",
    cnpj: "15.525.044/0001-02",
    telefone: "(13) 3561-3148",
    endereco: "Avenida Prefeito Jose Monteiro, 882",
  },
  {
    nome: "Moretto Motos",
    tipo_cliente: "juridica",
    cnpj: "55.570.013/0001-98",
    telefone: "(13) 99683-0029",
    endereco: "Avenida Antonio Emmerich, 108",
  },
  {
    nome: "Nery Motors",
    tipo_cliente: "fisica",
    cpf: "212.932.048-11",
    telefone: "(13) 3395-5318",
    endereco: "R. Frei Gaspar, 2175 - Parque de, Sao Vicente - SP",
  },
  {
    nome: "Paulo Motos",
    tipo_cliente: "juridica",
    cnpj: "32.678.105/0001-90",
    telefone: "(13) 3467-2916",
    endereco: "Avenida Antonio Emmerick, 205",
  },
  {
    nome: "PAULO ROBERTO TEIXEIRA",
    tipo_cliente: "fisica",
    cpf: "505.076.059-34",
    telefone: "",
    endereco: "",
  },
  {
    nome: "RICARDO LOJISTA",
    tipo_cliente: "fisica",
    cpf: "308.975.268-99",
    telefone: "",
    endereco: "",
  },
  {
    nome: "Dapraia Motos",
    tipo_cliente: "juridica",
    cnpj: "33.105.707/0001-11",
    telefone: "(13) 3326-9410",
    endereco: "Av. Antonio Emmerich, 84 - Vila Cascatinha, Sao Vicente",
  },
  {
    nome: "Rock Car Garage",
    tipo_cliente: "juridica",
    cnpj: "33.576.434/0001-93",
    telefone: "(13) 99188-6584",
    endereco: "Av. Prefeito Jose Monteiro, 666 - Jardim Independencia, Sao Vicente",
  },
  {
    nome: "BARE",
    tipo_cliente: "fisica",
    cpf: "025.441.898-86",
    telefone: "",
    endereco: "",
  },
];

function nowIso() {
  return new Date().toISOString();
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function toNumber(value) {
  return Number(value || 0);
}

function asBooleanStatus(value) {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  if (typeof value === "boolean") {
    return value;
  }

  return String(value).toLowerCase() === "ativo" || String(value).toLowerCase() === "true";
}

function createInitialDb() {
  return {
    counters: {
      usuarios: 3,
      clientes: SEEDED_CLIENTES.length + 1,
      servicos: 1,
      vendas: 1,
      despesas: 1,
    },
    usuarios: [
      {
        id: 1,
        nome: "Administrador Demo",
        email: "admin@vistoria.com",
        telefone: "(11) 99999-0001",
        senha: "admin123",
        tipo_usuario: "admin",
        ativo: true,
        created_at: nowIso(),
      },
      {
        id: 2,
        nome: "Carlos Lima",
        email: "carlos.lima@vistoria.com",
        telefone: "(11) 99999-0002",
        senha: "func123",
        tipo_usuario: "funcionario",
        ativo: true,
        created_at: nowIso(),
      },
    ],
    clientes: SEEDED_CLIENTES.map((cliente, index) => ({
      id: index + 1,
      nome: cliente.nome,
      tipo_cliente: cliente.tipo_cliente,
      cpf: cliente.cpf || "",
      cnpj: cliente.cnpj || "",
      telefone: cliente.telefone || "",
      endereco: cliente.endereco || "",
      ativo: true,
      created_at: nowIso(),
    })),
    servicos: [],
    vendas: [],
    despesas: [],
  };
}

function mergeSeedClientes(db) {
  const existingKeys = new Set(
    db.clientes.map((cliente) => `${cliente.nome}|${cliente.cpf || ""}|${cliente.cnpj || ""}`)
  );

  SEEDED_CLIENTES.forEach((cliente) => {
    const key = `${cliente.nome}|${cliente.cpf || ""}|${cliente.cnpj || ""}`;

    if (existingKeys.has(key)) {
      return;
    }

    db.clientes.push({
      id: nextId(db, "clientes"),
      nome: cliente.nome,
      tipo_cliente: cliente.tipo_cliente,
      cpf: cliente.cpf || "",
      cnpj: cliente.cnpj || "",
      telefone: cliente.telefone || "",
      endereco: cliente.endereco || "",
      ativo: true,
      created_at: nowIso(),
    });
  });

  return db;
}

function readDb() {
  const raw = localStorage.getItem(LOCAL_DB_KEY);

  if (!raw) {
    const initialDb = createInitialDb();
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(initialDb));
    return initialDb;
  }

  try {
    const db = JSON.parse(raw);
    mergeSeedClientes(db);
    if (!localStorage.getItem(LOCAL_VENDAS_CLEANUP_KEY) && Array.isArray(db.vendas) && db.vendas.length === 2) {
      db.vendas = [];
      localStorage.setItem(LOCAL_VENDAS_CLEANUP_KEY, "done");
    }
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
    return db;
  } catch (_error) {
    const initialDb = createInitialDb();
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(initialDb));
    return initialDb;
  }
}

function writeDb(db) {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
  return db;
}

function nextId(db, collection) {
  const current = Number(db.counters[collection] || 1);
  db.counters[collection] = current + 1;
  return current;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeVenda(db, venda) {
  const cliente = db.clientes.find((item) => item.id === venda.cliente_id) || null;
  const servico = db.servicos.find((item) => item.id === venda.servico_id) || null;
  const usuario = db.usuarios.find((item) => item.id === venda.usuario_id) || null;

  return {
    ...venda,
    cliente,
    servico,
    usuario,
  };
}

function filterByIncludes(value, search) {
  return String(value || "").toLowerCase().includes(String(search || "").toLowerCase());
}

function isWithinDateRange(value, start, end) {
  if (!value) {
    return false;
  }

  const normalized = String(value).slice(0, 10);

  if (start && normalized < start) {
    return false;
  }

  if (end && normalized > end) {
    return false;
  }

  return true;
}

function createError(message, status = 400, details = []) {
  const error = new Error(message);
  error.status = status;
  error.details = details;
  return error;
}

function localListUsuarios(db, params = {}) {
  const ativoFilter = asBooleanStatus(params.ativo);

  return db.usuarios.filter((item) => {
    if (params.nome && !filterByIncludes(item.nome, params.nome)) return false;
    if (params.email && !filterByIncludes(item.email, params.email)) return false;
    if (params.telefone && !filterByIncludes(item.telefone, params.telefone)) return false;
    if (params.tipo_usuario && item.tipo_usuario !== params.tipo_usuario) return false;
    if (ativoFilter !== undefined && item.ativo !== ativoFilter) return false;
    return true;
  });
}

function localListClientes(db, params = {}) {
  const ativoFilter = asBooleanStatus(params.ativo);

  return db.clientes.filter((item) => {
    if (params.nome && !filterByIncludes(item.nome, params.nome)) return false;
    if (params.telefone && !filterByIncludes(item.telefone, params.telefone)) return false;
    if (params.tipo_cliente && item.tipo_cliente !== params.tipo_cliente) return false;
    if (ativoFilter !== undefined && item.ativo !== ativoFilter) return false;
    return true;
  });
}

function localListServicos(db, params = {}) {
  const ativoFilter = asBooleanStatus(params.ativo);

  return db.servicos.filter((item) => {
    if (params.tipo_servico && item.tipo_servico !== params.tipo_servico) return false;
    if (params.tipo_veiculo && item.tipo_veiculo !== params.tipo_veiculo) return false;
    if (ativoFilter !== undefined && item.ativo !== ativoFilter) return false;
    return true;
  });
}

function localListVendas(db, params = {}) {
  return db.vendas
    .map((item) => normalizeVenda(db, item))
    .filter((item) => {
      if (params.documento) {
        const documento = item.cliente?.tipo_cliente === "fisica" ? item.cliente?.cpf : item.cliente?.cnpj;
        if (!filterByIncludes(documento, params.documento)) return false;
      }
      if (params.nome_cliente && !filterByIncludes(item.cliente?.nome, params.nome_cliente)) return false;
      if (params.placa_veiculo && !filterByIncludes(item.placa_veiculo, params.placa_veiculo)) return false;
      if (params.nome_veiculo && !filterByIncludes(item.nome_veiculo, params.nome_veiculo)) return false;
      if (params.modelo_veiculo && !filterByIncludes(item.modelo_veiculo, params.modelo_veiculo)) return false;
      if (params.status_pagamento && item.status_pagamento !== params.status_pagamento) return false;
      return true;
    });
}

function localListDespesas(db, params = {}) {
  const items = db.despesas.filter((item) => {
    if (params.descricao && !filterByIncludes(item.descricao, params.descricao)) return false;
    if (params.categoria && !filterByIncludes(item.categoria, params.categoria)) return false;
    if (params.data_inicio && String(item.data_despesa) < String(params.data_inicio)) return false;
    if (params.data_fim && String(item.data_despesa) > String(params.data_fim)) return false;
    if (params.valor_min && Number(item.valor) < Number(params.valor_min)) return false;
    if (params.valor_max && Number(item.valor) > Number(params.valor_max)) return false;
    return true;
  });

  return items;
}

function buildDashboard(db, params = {}) {
  const vendas = db.vendas
    .map((item) => normalizeVenda(db, item))
    .filter((item) => isWithinDateRange(item.data_venda, params.data_inicio, params.data_fim));
  const despesas = db.despesas.filter((item) => isWithinDateRange(item.data_despesa, params.data_inicio, params.data_fim));

  const totalVendas = vendas.reduce((sum, item) => sum + toNumber(item.valor), 0);
  const totalDespesas = despesas.reduce((sum, item) => sum + toNumber(item.valor), 0);
  const pendentes = vendas.filter((item) => item.status_pagamento === "pendente");
  const atrasadas = vendas.filter((item) => item.status_pagamento === "atrasado");

  const porTipoCliente = vendas.reduce((acc, item) => {
    const label = item.cliente?.tipo_cliente === "juridica" ? "Pessoa juridica" : "Pessoa fisica";
    acc[label] = (acc[label] || 0) + toNumber(item.valor);
    return acc;
  }, {});

  const porTipoServico = vendas.reduce((acc, item) => {
    const label = item.servico?.tipo_servico || "Nao informado";
    acc[label] = (acc[label] || 0) + toNumber(item.valor);
    return acc;
  }, {});

  return {
    data: {
      periodo: {
        data_inicio: params.data_inicio || "Nao definido",
        data_fim: params.data_fim || "Nao definido",
      },
      indicadores: {
        total_vendas: {
          valor: totalVendas,
          quantidade: vendas.length,
        },
        total_despesas: {
          valor: totalDespesas,
          quantidade: despesas.length,
        },
        lucro_estimado: totalVendas - totalDespesas,
        vendas_pendentes: {
          valor: pendentes.reduce((sum, item) => sum + toNumber(item.valor), 0),
          quantidade: pendentes.length,
        },
        vendas_atrasadas: {
          valor: atrasadas.reduce((sum, item) => sum + toNumber(item.valor), 0),
          quantidade: atrasadas.length,
        },
      },
      graficos: {
        vendas_por_tipo_cliente: {
          detalhes: Object.entries(porTipoCliente).map(([label, valor]) => ({ label, valor })),
        },
        vendas_por_tipo_servico: {
          detalhes: Object.entries(porTipoServico).map(([label, valor]) => ({ label, valor })),
        },
      },
    },
  };
}

function getVendaVehicleType(venda, db) {
  const servico = db.servicos.find((item) => item.id === venda.servico_id) || null;
  return String(servico?.tipo_veiculo || "").toLowerCase();
}

function buildFechamentoMensal(db, params = {}) {
  const mes = String(params.mes || "").trim();
  const clienteId = String(params.cliente_id || "").trim();
  const selectedClient = db.clientes.find((item) => String(item.id) === clienteId) || null;

  const detalhamento = db.vendas
    .map((item) => normalizeVenda(db, item))
    .filter((item) => {
      const itemMes = String(item.data_venda || "").slice(0, 7);

      if (mes && itemMes !== mes) return false;
      if (clienteId && String(item.cliente_id) !== clienteId) return false;
      return true;
    })
    .map((item) => ({
      id: item.id,
      cliente_id: item.cliente_id,
      funcionario_id: item.usuario_id,
      data_vistoria: item.data_venda,
      cliente: item.cliente?.nome || "-",
      placa: item.placa_veiculo || "",
      veiculo: item.nome_veiculo || item.modelo_veiculo || "Nao informado",
      tipo_veiculo: getVendaVehicleType(item, db) || "nao informado",
      servico: item.servico?.tipo_servico || "-",
      valor: Number(item.valor || 0),
      funcionario: item.usuario?.nome || "-",
      status: item.status_pagamento || "",
      observacao: item.observacoes || "",
      documento: item.cliente?.tipo_cliente === "juridica" ? item.cliente?.cnpj || "" : item.cliente?.cpf || "",
    }));

  const resumo = detalhamento.reduce(
    (acc, item) => {
      const tipo = String(item.tipo_veiculo || "").toLowerCase();
      acc.total_vistorias += 1;
      acc.total_faturado += Number(item.valor || 0);

      if (tipo === "carro") acc.quantidade_carros += 1;
      if (tipo === "moto") acc.quantidade_motos += 1;
      if (tipo === "caminhao" || tipo === "caminhão") acc.quantidade_caminhoes += 1;

      return acc;
    },
    {
      total_vistorias: 0,
      total_faturado: 0,
      quantidade_carros: 0,
      quantidade_motos: 0,
      quantidade_caminhoes: 0,
    }
  );

  return {
    filtros_aplicados: {
      mes,
      cliente_id: clienteId ? Number(clienteId) : null,
      cliente_nome: selectedClient?.nome || "",
    },
    resumo,
    total_geral: resumo.total_faturado,
    detalhamento,
  };
}

function buildFechamentoFiltros(db) {
  const meses = [...new Set(db.vendas.map((item) => String(item.data_venda || "").slice(0, 7)).filter(Boolean))]
    .sort((a, b) => b.localeCompare(a));

  const clientes = db.clientes
    .filter((item) => item.ativo !== false)
    .map((item) => ({ id: item.id, nome: item.nome }))
    .sort((a, b) => String(a.nome).localeCompare(String(b.nome)));

  return { clientes, meses };
}

function parsePathAndQuery(pathWithQuery) {
  const [path, query = ""] = pathWithQuery.split("?");
  const params = Object.fromEntries(new URLSearchParams(query).entries());
  return { path, params };
}

function localRequest(pathWithQuery, options = {}) {
  const db = readDb();
  const { path, params } = parsePathAndQuery(pathWithQuery);
  const method = String(options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};

  if (method === "GET" && path === "/usuarios") {
    return { data: clone(localListUsuarios(db, params)) };
  }

  if (method === "POST" && path === "/usuarios") {
    const emailExists = db.usuarios.some((item) => item.email === body.email);
    if (emailExists) throw createError("Ja existe um usuario com esse email.", 409);

    const item = {
      id: nextId(db, "usuarios"),
      nome: body.nome,
      email: body.email,
      telefone: body.telefone || "",
      senha: body.senha || "",
      tipo_usuario: body.tipo_usuario || "funcionario",
      ativo: body.ativo !== false,
      created_at: nowIso(),
    };

    db.usuarios.push(item);
    writeDb(db);
    return { data: clone(item) };
  }

  if (method === "GET" && path.startsWith("/usuarios/")) {
    const id = Number(path.split("/")[2]);
    const item = db.usuarios.find((entry) => entry.id === id);
    if (!item) throw createError("Usuario nao encontrado.", 404);
    return { data: clone(item) };
  }

  if (method === "PUT" && path.startsWith("/usuarios/")) {
    const id = Number(path.split("/")[2]);
    const index = db.usuarios.findIndex((entry) => entry.id === id);
    if (index < 0) throw createError("Usuario nao encontrado.", 404);

    db.usuarios[index] = {
      ...db.usuarios[index],
      ...body,
    };
    writeDb(db);
    return { data: clone(db.usuarios[index]) };
  }

  if (method === "PATCH" && path.endsWith("/status") && path.startsWith("/usuarios/")) {
    const id = Number(path.split("/")[2]);
    const item = db.usuarios.find((entry) => entry.id === id);
    if (!item) throw createError("Usuario nao encontrado.", 404);
    item.ativo = Boolean(body.ativo);
    writeDb(db);
    return { data: clone(item) };
  }

  if (method === "GET" && path === "/clientes") {
    return { data: clone(localListClientes(db, params)) };
  }

  if (method === "POST" && path === "/clientes") {
    const item = {
      id: nextId(db, "clientes"),
      tipo_cliente: body.tipo_cliente,
      nome: body.nome,
      cpf: body.cpf || "",
      cnpj: body.cnpj || "",
      telefone: body.telefone || "",
      email: body.email || "",
      endereco: body.endereco || "",
      ativo: body.ativo !== false,
      created_at: nowIso(),
    };

    db.clientes.push(item);
    writeDb(db);
    return { data: clone(item) };
  }

  if (method === "GET" && path.startsWith("/clientes/")) {
    const id = Number(path.split("/")[2]);
    const item = db.clientes.find((entry) => entry.id === id);
    if (!item) throw createError("Cliente nao encontrado.", 404);
    return { data: clone(item) };
  }

  if (method === "PUT" && path.startsWith("/clientes/")) {
    const id = Number(path.split("/")[2]);
    const index = db.clientes.findIndex((entry) => entry.id === id);
    if (index < 0) throw createError("Cliente nao encontrado.", 404);

    db.clientes[index] = {
      ...db.clientes[index],
      ...body,
    };
    writeDb(db);
    return { data: clone(db.clientes[index]) };
  }

  if (method === "PATCH" && path.endsWith("/status") && path.startsWith("/clientes/")) {
    const id = Number(path.split("/")[2]);
    const item = db.clientes.find((entry) => entry.id === id);
    if (!item) throw createError("Cliente nao encontrado.", 404);
    item.ativo = Boolean(body.ativo);
    writeDb(db);
    return { data: clone(item) };
  }

  if (method === "GET" && path === "/servicos") {
    return { data: clone(localListServicos(db, params)) };
  }

  if (method === "POST" && path === "/servicos") {
    const item = {
      id: nextId(db, "servicos"),
      tipo_servico: body.tipo_servico,
      tipo_veiculo: body.tipo_veiculo,
      descricao: body.descricao || "",
      valor_base: toNumber(body.valor_base),
      ativo: body.ativo !== false,
      created_at: nowIso(),
    };

    db.servicos.push(item);
    writeDb(db);
    return { data: clone(item) };
  }

  if (method === "GET" && path.startsWith("/servicos/")) {
    const id = Number(path.split("/")[2]);
    const item = db.servicos.find((entry) => entry.id === id);
    if (!item) throw createError("Servico nao encontrado.", 404);
    return { data: clone(item) };
  }

  if (method === "PUT" && path.startsWith("/servicos/")) {
    const id = Number(path.split("/")[2]);
    const index = db.servicos.findIndex((entry) => entry.id === id);
    if (index < 0) throw createError("Servico nao encontrado.", 404);

    db.servicos[index] = {
      ...db.servicos[index],
      ...body,
    };
    writeDb(db);
    return { data: clone(db.servicos[index]) };
  }

  if (method === "PATCH" && path.endsWith("/status") && path.startsWith("/servicos/")) {
    const id = Number(path.split("/")[2]);
    const item = db.servicos.find((entry) => entry.id === id);
    if (!item) throw createError("Servico nao encontrado.", 404);
    item.ativo = Boolean(body.ativo);
    writeDb(db);
    return { data: clone(item) };
  }

  if (method === "GET" && path === "/vendas/dependencies") {
    return {
      data: {
        clientes: clone(db.clientes.filter((item) => item.ativo)),
        servicos: clone(db.servicos.filter((item) => item.ativo)),
        usuarios: clone(db.usuarios.filter((item) => item.ativo)),
      },
    };
  }

  if (method === "GET" && path === "/vendas") {
    return { data: clone(localListVendas(db, params)) };
  }

  if (method === "POST" && path === "/vendas") {
    const cliente = db.clientes.find((item) => item.id === Number(body.cliente_id) && item.ativo);
    const servico = db.servicos.find((item) => item.id === Number(body.servico_id) && item.ativo);
    const usuario = db.usuarios.find((item) => item.id === Number(body.usuario_id) && item.ativo);

    if (!cliente) throw createError("Selecione um cliente ativo.", 400);
    if (!servico) throw createError("Selecione um servico ativo.", 400);
    if (!usuario) throw createError("Selecione um usuario ativo.", 400);

    const item = {
      id: nextId(db, "vendas"),
      cliente_id: Number(body.cliente_id),
      servico_id: Number(body.servico_id),
      usuario_id: Number(body.usuario_id),
      valor: toNumber(body.valor),
      status_pagamento: body.status_pagamento || "pendente",
      data_venda: body.data_venda || todayIsoDate(),
      data_vencimento: body.data_vencimento || body.data_venda || todayIsoDate(),
      data_pagamento: body.data_pagamento || "",
      placa_veiculo: body.placa_veiculo || "",
      nome_veiculo: body.nome_veiculo || "",
      modelo_veiculo: body.modelo_veiculo || "",
      observacoes: body.observacoes || "Sem observacoes.",
      created_at: nowIso(),
    };

    db.vendas.push(item);
    writeDb(db);
    return { data: clone(normalizeVenda(db, item)) };
  }

  if (method === "GET" && path.startsWith("/vendas/")) {
    const id = Number(path.split("/")[2]);
    const item = db.vendas.find((entry) => entry.id === id);
    if (!item) throw createError("Venda nao encontrada.", 404);
    return { data: clone(normalizeVenda(db, item)) };
  }

  if (method === "DELETE" && path.startsWith("/vendas/")) {
    const id = Number(path.split("/")[2]);
    const index = db.vendas.findIndex((entry) => entry.id === id);
    if (index < 0) throw createError("Venda nao encontrada.", 404);
    db.vendas.splice(index, 1);
    writeDb(db);
    return { success: true };
  }

  if (method === "GET" && path === "/despesas") {
    const items = localListDespesas(db, params);
    return {
      data: clone(items),
      meta: {
        total_valor: items.reduce((sum, item) => sum + toNumber(item.valor), 0),
        total_registros: items.length,
      },
    };
  }

  if (method === "POST" && path === "/despesas") {
    const item = {
      id: nextId(db, "despesas"),
      descricao: body.descricao || "",
      categoria: body.categoria || "",
      valor: toNumber(body.valor),
      data_cadastro: body.data_cadastro || "",
      data_despesa: body.data_despesa || todayIsoDate(),
      observacoes: body.observacoes || "",
      created_at: nowIso(),
    };

    db.despesas.push(item);
    writeDb(db);
    return { data: clone(item) };
  }

  if (method === "GET" && path.startsWith("/despesas/")) {
    const id = Number(path.split("/")[2]);
    const item = db.despesas.find((entry) => entry.id === id);
    if (!item) throw createError("Despesa nao encontrada.", 404);
    return { data: clone(item) };
  }

  if (method === "PUT" && path.startsWith("/despesas/")) {
    const id = Number(path.split("/")[2]);
    const index = db.despesas.findIndex((entry) => entry.id === id);
    if (index < 0) throw createError("Despesa nao encontrada.", 404);

    db.despesas[index] = {
      ...db.despesas[index],
      ...body,
      valor: toNumber(body.valor),
    };
    writeDb(db);
    return { data: clone(db.despesas[index]) };
  }

  if (method === "DELETE" && path.startsWith("/despesas/")) {
    const id = Number(path.split("/")[2]);
    const index = db.despesas.findIndex((entry) => entry.id === id);
    if (index < 0) throw createError("Despesa nao encontrada.", 404);
    db.despesas.splice(index, 1);
    writeDb(db);
    return { success: true };
  }

  if (method === "GET" && path === "/dashboard") {
    return buildDashboard(db, params);
  }

  if (method === "GET" && path === "/fechamento-mensal/filtros") {
    return {
      data: clone(buildFechamentoFiltros(db)),
    };
  }

  if (method === "GET" && path === "/fechamento-mensal") {
    return {
      data: clone(buildFechamentoMensal(db, params)),
    };
  }

  throw createError("Rota local nao implementada.", 404);
}

export function buildQuery(params = {}) {
  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });

  const query = search.toString();
  return query ? `?${query}` : "";
}

export function getErrorMessage(error) {
  if (error?.details?.length) {
    return error.details.join(" ");
  }

  return error?.message || "Erro ao comunicar com a API.";
}

async function fetchRemote(path, options = {}) {
  const token = getToken();

  if (!token && !path.startsWith("/auth/")) {
    clearStoredSession();
    window.location.hash = "#login";
    throw createError("Sessao expirada. Faça login novamente.", 401);
  }

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || "Erro ao comunicar com a API.");
    error.status = response.status;
    error.details = data.errors || [];
    error.response = data;

    if (response.status === 401) {
      clearToken();
      clearStoredSession();
      window.location.hash = "#login";
    }

    throw error;
  }

  return data;
}

export async function request(path, options = {}) {
  return fetchRemote(path, options);
}

export const api = {
  get(path, params) {
    return request(`${path}${buildQuery(params)}`);
  },
  post(path, body) {
    return request(path, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
  put(path, body) {
    return request(path, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  },
  patch(path, body) {
    return request(path, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },
  delete(path) {
    return request(path, {
      method: "DELETE",
    });
  },
};
