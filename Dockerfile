# syntax=docker/dockerfile:1.7
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
# Country database for the anonymous usage statistics (DB-IP Lite, CC BY 4.0); a failed download only warns.
RUN mkdir -p geoip && npx tsx scripts/fetch-geoip.ts geoip/dbip-country-lite.mmdb
RUN npm prune --omit=dev

FROM gcr.io/distroless/nodejs24-debian12:nonroot
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/skills ./skills
COPY --from=build /app/public ./public
COPY --from=build /app/geoip ./geoip
EXPOSE 3000
# Required at runtime: PUBLIC_URL (https://…), OAUTH_SECRET (32+ bytes).
CMD ["dist/index.js", "--http"]
