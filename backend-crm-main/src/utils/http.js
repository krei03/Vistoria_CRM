function createHttpError(message, status = 400, details = []) {
  const error = new Error(message);
  error.status = status;
  error.details = details;
  return error;
}

function asyncHandler(handler) {
  return async (request, response, next) => {
    try {
      await handler(request, response, next);
    } catch (error) {
      next(error);
    }
  };
}

module.exports = {
  createHttpError,
  asyncHandler,
};
