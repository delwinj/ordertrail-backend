FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production DB_SSL_CA_FILE=/app/rds-ca.pem
# RDS certificate authorities. Files from a URL default to mode 600, which the
# non-root user can't read. Keep this in an existing folder: --chmod also
# applies to any folder it creates, and 644 makes a folder unusable.
ADD --chmod=644 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem /app/rds-ca.pem
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY migrations ./migrations
# The "node" user, as a number so Kubernetes runAsNonRoot can check it.
USER 1000
EXPOSE 3000
CMD ["node", "dist/server.js"]
