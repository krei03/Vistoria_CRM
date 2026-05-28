const { createHttpError } = require("../utils/http");

module.exports = (...roles) => (request, response, next) => {
  if (!request.user) {
    next(createHttpError("Acesso nao autorizado.", 401));
    return;
  }

  if (roles.length && !roles.includes(request.user.tipo_usuario)) {
    next(createHttpError("Voce nao possui permissao para executar esta acao.", 403));
    return;
  }

  next();
};
