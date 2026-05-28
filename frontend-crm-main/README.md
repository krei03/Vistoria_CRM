# Frontend

Interface em JavaScript Vanilla preparada para deploy estatico na Vercel.

## Build

- `npm run build`

Esse comando gera o arquivo `env.js` com a URL publica da API usada em producao.

## Configuracao

- A API e lida por `window.__APP_CONFIG__.API_BASE_URL`
- A Vercel deve informar `FRONTEND_API_URL` no build
- O frontend pode ser publicado de forma independente do backend

## Deploy

- Publicar somente a pasta `frontend/`
- Root Directory: `frontend`
- Build Command: `npm run build`
- Output Directory: `.`
- O passo a passo completo esta em [DEPLOY.md](../DEPLOY.md)
