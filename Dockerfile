FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install --only=production

COPY . .

RUN mkdir -p data

EXPOSE 3200

CMD ["node", "server.js"]
