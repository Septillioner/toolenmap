FROM node:22-alpine

WORKDIR /app

COPY shared ./shared
COPY backend/package.json backend/package-lock.json ./backend/

WORKDIR /app/backend
RUN npm ci --omit=dev

COPY backend ./
RUN chmod +x docker-entrypoint.sh && sed -i 's/\r$//' docker-entrypoint.sh

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=5001

EXPOSE 5001

ENTRYPOINT ["./docker-entrypoint.sh"]
