FROM node:22-alpine AS web
WORKDIR /web
COPY employee-attendance-frontend/package*.json ./
RUN npm ci
COPY employee-attendance-frontend .
RUN VITE_API_URL=/ npx vite build --outDir dist

FROM node:22-alpine
WORKDIR /app
COPY attendance-backend/package*.json ./
RUN npm ci --omit=dev
COPY attendance-backend .
COPY --from=web /web/dist ./public
RUN mkdir -p uploads/organisation && chown -R node:node /app
ENV NODE_ENV=production PORT=5000
LABEL tenant.data-dir=/app/uploads
USER node
EXPOSE 5000
CMD ["node", "server.js"]
