# Self-host image for the web app (the VPS path in docs/DEPLOYMENT.md §8).
# Vercel does NOT use this — it builds the app natively. Build from the repo root:
#   docker build -f apps/web/Dockerfile \
#     --build-arg NEXT_PUBLIC_SUPABASE_URL=... \
#     --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=... \
#     --build-arg NEXT_PUBLIC_APP_URL=... -t notion-clone-web .
#
# NEXT_PUBLIC_* values are inlined at build time, so they are build args here.

FROM node:22-slim AS builder
WORKDIR /app
# Install workspace deps using only the manifests first for better layer caching.
COPY package.json package-lock.json ./
COPY apps/web/package.json ./apps/web/package.json
COPY desktop/package.json ./desktop/package.json
COPY mobile/package.json ./mobile/package.json
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w apps/web

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN useradd -m nextjs
# `output: "standalone"` produces a self-contained server with a minimal
# node_modules; static assets and public/ must be copied alongside it.
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder /app/apps/web/public ./apps/web/public
USER nextjs
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
