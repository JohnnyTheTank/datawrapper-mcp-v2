# syntax=docker/dockerfile:1.7
# Base images are pinned by digest (reproducible builds); Dependabot (docker) proposes updates.
FROM node:26-slim@sha256:abe7e5a82b61a8ef67b315b85497c9e65173387ccf2f4a029248184b8e020be5 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
# Country database for the anonymous usage statistics (DB-IP Lite, CC BY 4.0). Not pinned: DB-IP keeps
# only the last two monthly files. A failed or implausible download only warns (countries "unknown").
RUN mkdir -p geoip && npx tsx scripts/fetch-geoip.ts geoip/dbip-country-lite.mmdb
RUN npm prune --omit=dev

FROM gcr.io/distroless/nodejs24-debian12:nonroot@sha256:14d42e2511532589a7c7e01a753667a74fcc96266e137e8125006b87b0c32d0a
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
