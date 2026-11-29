# Build stage
FROM node:24-alpine AS build

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Production stage
FROM node:24-alpine AS production

WORKDIR /usr/src/app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=build /usr/src/app/dist ./dist

USER node

# Hosting platforms inject PORT; 8080 remains the local/default value.
ENV PORT=8080
EXPOSE 8080

CMD ["node", "dist/main.js"]
