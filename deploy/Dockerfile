# syntax=docker/dockerfile:1.7

ARG NODE_IMAGE=node:20-bookworm-slim

FROM ${NODE_IMAGE} AS builder

ARG TARGETARCH
ARG MEDUSA_BACKEND_URL=https://shop.example.com
ARG NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_BASE_URL=https://shop.example.com
ARG NEXT_PUBLIC_DEFAULT_REGION=tw
ARG NEXT_PUBLIC_MEDUSA_LOCALES_ENABLED=false
ARG NEXT_PUBLIC_IMAGE_HOST_PROTOCOL=https
ARG NEXT_PUBLIC_IMAGE_HOST_HOSTNAME=img.example.com
ARG NEXT_PUBLIC_IMAGE_HOST_PATHNAME=/**

ENV CI=true \
    PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    MEDUSA_BACKEND_URL=${MEDUSA_BACKEND_URL} \
    NEXT_PUBLIC_MEDUSA_BACKEND_URL=${MEDUSA_BACKEND_URL} \
    NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=${NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY} \
    NEXT_PUBLIC_BASE_URL=${NEXT_PUBLIC_BASE_URL} \
    NEXT_PUBLIC_DEFAULT_REGION=${NEXT_PUBLIC_DEFAULT_REGION} \
    NEXT_PUBLIC_MEDUSA_LOCALES_ENABLED=${NEXT_PUBLIC_MEDUSA_LOCALES_ENABLED} \
    NEXT_PUBLIC_IMAGE_HOST_PROTOCOL=${NEXT_PUBLIC_IMAGE_HOST_PROTOCOL} \
    NEXT_PUBLIC_IMAGE_HOST_HOSTNAME=${NEXT_PUBLIC_IMAGE_HOST_HOSTNAME} \
    NEXT_PUBLIC_IMAGE_HOST_PATHNAME=${NEXT_PUBLIC_IMAGE_HOST_PATHNAME}

RUN test "${TARGETARCH}" = "amd64"

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates g++ make python3 \
    && apt-get clean \
    && find /var/lib/apt/lists -mindepth 1 -delete

RUN corepack enable \
    && corepack prepare pnpm@10.11.1 --activate

WORKDIR /workspace

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY apps/launcher/package.json apps/launcher/package.json
COPY apps/storefront/package.json apps/storefront/package.json
COPY apps/uploader/package.json apps/uploader/package.json

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm --filter @secondhand/backend build
RUN cd apps/backend/.medusa/server \
    && npm install --omit=dev --no-audit --no-fund
RUN pnpm --filter @secondhand/uploader build
RUN pnpm --filter @secondhand/storefront build

FROM ${NODE_IMAGE} AS runtime-base

ENV NODE_ENV=production

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates tini \
    && apt-get clean \
    && find /var/lib/apt/lists -mindepth 1 -delete

ENTRYPOINT ["tini", "--"]

FROM runtime-base AS backend

WORKDIR /app
COPY --from=builder --chown=node:node /workspace/apps/backend/.medusa/server/ ./

USER node
EXPOSE 9000
CMD ["npm", "start"]

FROM runtime-base AS storefront

ENV HOSTNAME=0.0.0.0 \
    PORT=8000

WORKDIR /app
COPY --from=builder --chown=node:node /workspace/apps/storefront/.next/standalone/ ./
COPY --from=builder --chown=node:node /workspace/apps/storefront/.next/static/ ./apps/storefront/.next/static/
COPY --from=builder --chown=node:node /workspace/apps/storefront/public/ ./apps/storefront/public/

USER node
EXPOSE 8000
CMD ["node", "apps/storefront/server.js"]

FROM runtime-base AS uploader

ENV PRODUCT_UPLOADER_PORT=8100

WORKDIR /app
COPY --from=builder --chown=node:node /workspace/apps/uploader/dist/ ./

USER node
EXPOSE 8100
CMD ["node", "server.mjs"]
