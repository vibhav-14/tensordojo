# The API as a container. Build from the repository root:
#   docker build -f apps/api/Dockerfile -t tensordojo-api .
# Migrations and content are applied by the release, not by a starting container.
FROM node:24-slim AS build
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
# The root too: it holds TypeScript.
RUN pnpm install --frozen-lockfile --filter tensordojo --filter "@tensordojo/api..."
RUN pnpm --filter "@tensordojo/api..." build
RUN pnpm --filter @tensordojo/api deploy --prod /out

FROM node:24-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
WORKDIR /app
COPY --from=build /out/package.json ./
COPY --from=build /out/node_modules node_modules
COPY --from=build /out/dist dist
COPY --from=build /out/drizzle drizzle
USER node
EXPOSE 8080
# Node itself, not through pnpm, so it gets the host's request to stop.
CMD ["node", "dist/index.js"]
