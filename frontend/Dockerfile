FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY public ./public
COPY src ./src
ENV CI=false GENERATE_SOURCEMAP=false
RUN npm run build

FROM nginx:1.27-alpine
# Szablon jest renderowany przy starcie (BACKEND_HOST ustawia docker-compose)
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/build /usr/share/nginx/html
EXPOSE 80
