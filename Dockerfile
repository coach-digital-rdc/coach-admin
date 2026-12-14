# Image of the administration for the servers (Coolify, B32): the application is built, then
# served by nginx under /admin/. The address of the API is fixed at build time.
FROM node:20-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_URL
ARG VITE_MAX_REGION_LEVEL=2
ENV VITE_API_URL=$VITE_API_URL \
    VITE_MAX_REGION_LEVEL=$VITE_MAX_REGION_LEVEL
RUN test -n "$VITE_API_URL" || (echo "VITE_API_URL is required (e.g. https://api.example.org/api)" && exit 1)
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html/admin
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/admin/ || exit 1
