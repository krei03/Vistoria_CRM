module.exports = (error, request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  response.status(error.status || 500).json({
    success: false,
    message: error.message || "Erro interno do servidor.",
    errors: error.details || [],
  });
};
