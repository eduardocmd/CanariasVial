FROM oven/bun:1-alpine

WORKDIR /app

COPY package.json bun.lockb* ./
RUN bun install --production

COPY tsconfig.json index.ts ./
COPY src ./src

EXPOSE 3000

CMD ["bun", "run", "src/index.ts"]

