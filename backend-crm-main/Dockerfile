FROM node:20-alpine

WORKDIR /usr/src/app

COPY package.json package-lock.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 3000
ENV PORT=3000
CMD ["node", "server.js"]
