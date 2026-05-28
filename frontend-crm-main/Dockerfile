FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json ./
COPY scripts ./scripts
COPY index.html ./
COPY main.js ./
COPY env.example.js ./
COPY src ./src
COPY public ./public

ARG FRONTEND_API_URL=http://backend:3000
ENV FRONTEND_API_URL=${FRONTEND_API_URL}

RUN npm install
RUN npm run build

FROM nginx:stable-alpine
COPY --from=builder /app/public /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
