# Usa Node 20
FROM node:20
# Carpeta donde va el bot
WORKDIR /app
# Copia los archivos de dependencias
COPY package*.json ./
# Instala las dependencias
RUN npm install --omit=dev
# Copia todo lo demás
COPY . .
# Prende el bot
CMD ["node", "src/index.js"]