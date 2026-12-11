# Local stdio bridge to the hosted Files.fm MCP server (https://files.fm/mcp).
# It still speaks MCP over stdio: the MCP client starts the container with
# `docker run -i` (never -t) and the bridge exits when the client closes stdin.
#
#   docker build -t filesfm-mcp .
#
# The MCP Registry checks this label against server.json's name.
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json tsconfig.json ./
COPY src ./src
RUN npm ci && npm run build && npm prune --omit=dev

FROM node:22-alpine
LABEL org.opencontainers.image.title="Files.fm MCP (stdio bridge)" \
      org.opencontainers.image.description="Local stdio bridge to the hosted Files.fm MCP server" \
      org.opencontainers.image.source="https://github.com/filesdotfm/filesfm-mcp" \
      org.opencontainers.image.licenses="MIT" \
      io.modelcontextprotocol.server.name="io.github.filesdotfm/filesfm"
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /src/node_modules ./node_modules
COPY --from=build /src/dist ./dist
COPY package.json README.md LICENSE ./
USER node
ENTRYPOINT ["node", "dist/index.js"]
