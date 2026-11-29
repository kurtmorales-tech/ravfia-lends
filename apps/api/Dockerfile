FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production API_BIND=0.0.0.0 PORT=4100
COPY --chown=node:node apps/api/server.ts apps/api/store.ts apps/api/sdp.ts ./
USER node
CMD ["node", "server.ts"]
