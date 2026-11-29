FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/customer/package.json apps/customer/package.json
COPY apps/api/package.json apps/api/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN npm ci
COPY apps/customer apps/customer
COPY packages/contracts packages/contracts
RUN npm run build -w @ravfia/customer

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/apps/customer/.next/standalone/ ./
COPY --from=build --chown=node:node /app/apps/customer/.next/static ./apps/customer/.next/static
USER node
CMD ["node", "apps/customer/server.js"]
