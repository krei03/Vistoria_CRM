# Backend

API REST em Node.js + Express pronta para subir na Railway.

## Scripts

- `npm start`: inicia a API em producao
- `npm run dev`: inicia a API em ambiente local

## Ambiente

- Porta via `process.env.PORT`
- Banco via `DATABASE_URL` ou variaveis `DB_*`
- CORS controlado por `FRONTEND_URL` e `FRONTEND_PREVIEW_URLS`
- Autenticacao por token assinada com `JWT_SECRET`

## Banco de dados

- O schema fica em `src/database/schema.sql`
- A inicializacao das tabelas roda automaticamente na subida
- Usuarios iniciais podem ser criados via variaveis `SEED_*`

## Deploy

- Railway deve publicar somente a pasta `backend/`
- Use `backend/.env.example` como base das variaveis
- O passo a passo completo esta em [DEPLOY.md](../DEPLOY.md)
