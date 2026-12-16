# The server build installs the locked monorepo dependencies once.
# Compose provides this image through additional_contexts.
FROM server_image AS build
WORKDIR /app
COPY client client
RUN npm run build --workspace client
FROM nginx:1.28-alpine
COPY infrastructure/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist /usr/share/nginx/html
