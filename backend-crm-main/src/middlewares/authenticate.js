const { query } = require("../../connection");
const { verifyToken } = require("../utils/token");
const { createHttpError, asyncHandler } = require("../utils/http");

module.exports = asyncHandler(async (request, response, next) => {
  const authorization = request.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!token) {
    throw createHttpError("Acesso nao autorizado.", 401);
  }

  let payload;

  try {
    payload = verifyToken(token);
  } catch (_error) {
    throw createHttpError("Sessao invalida ou expirada.", 401);
  }

  const users = await query(
    "SELECT id, nome, email, telefone, tipo_usuario, ativo, created_at FROM usuarios WHERE id = ? LIMIT 1",
    [payload.sub]
  );
  const user = users[0];

  if (!user || !user.ativo) {
    throw createHttpError("Usuario nao autorizado.", 401);
  }

  request.user = user;
  request.tokenPayload = payload;
  next();
});
