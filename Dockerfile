FROM oven/bun:1.4.5 AS bun
FROM node:24-bookworm-slim
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
WORKDIR /app
COPY package.json bun.lock turbo.json ./
COPY packages/frontend/package.json packages/frontend/package.json
COPY packages/api/package.json packages/api/package.json
RUN bun install --frozen-lockfile
COPY . .
RUN cd packages/api && npm ci --workspaces=false --omit=dev
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN test -n "$NEXT_PUBLIC_TURNSTILE_SITE_KEY" && cd packages/frontend && bun run build
ENV NODE_ENV=production
USER node
CMD ["node","packages/api/server.mjs"]
