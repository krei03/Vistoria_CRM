const express = require("express");

const { query } = require("../../connection");
const authenticate = require("../middlewares/authenticate");
const { createHttpError, asyncHandler } = require("../utils/http");
const { generateToken } = require("../utils/token");

const router = express.Router();

router.post(
  "/login",
  asyncHandler(async (request, response) => {
    const { email, senha } = request.body || {};

    if (!email || !senha) {
      throw createHttpError("Informe email e senha para continuar.", 400);
    }

    const rows = await query(
      `
        SELECT id, nome, email, telefone, senha, tipo_usuario, ativo, created_at
        FROM usuarios
        WHERE email = ?
        LIMIT 1
      `,
      [String(email).trim().toLowerCase()]
    );
    const user = rows[0];

    if (!user || user.senha !== senha) {
      throw createHttpError("Credenciais invalidas.", 401);
    }

    if (!user.ativo) {
      throw createHttpError("Este usuario esta inativo.", 403);
    }

    const token = generateToken(user);

    response.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          nome: user.nome,
          email: user.email,
          telefone: user.telefone,
          tipo_usuario: user.tipo_usuario,
          ativo: Boolean(user.ativo),
          created_at: user.created_at,
        },
      },
    });
  })
);

router.get(
  "/me",
  authenticate,
  asyncHandler(async (request, response) => {
    response.json({
      success: true,
      user: request.user,
    });
  })
);

module.exports = router;
