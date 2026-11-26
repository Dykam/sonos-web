# Vue CLI 4 / webpack 4 cannot build on Node 17+ (OpenSSL 3 drops md4); Node 16 is only used to build
FROM node:16-bullseye-slim AS client
WORKDIR /client
COPY client/package.json client/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build

FROM node:24-bookworm-slim
ENV NODE_ENV=production PORT=5050 REGION=EU
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY server/src ./src
COPY --from=client /client/dist ./dist
USER node
EXPOSE 5050
CMD ["node", "src/server.js"]
