FROM node:24-slim AS build
WORKDIR /app
RUN npm install -g pnpm@12.23.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN pnpm rebuild && pnpm exec nuxt prepare && pnpm build

FROM node:24-slim
ENV NODE_ENV=production NUXT_DATA_DIR=/data HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY --from=build /app/.output ./.output
COPY --from=build /app/drizzle ./drizzle
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# Without a mounted volume, every redeploy would silently delete all photos.
CMD ["sh", "-c", "grep -q ' /data ' /proc/mounts || { echo 'Mount a persistent volume at /data' >&2; exit 1; }; exec node .output/server/index.mjs"]
