# FROM node:lts-bullseye-slim
# Node 26.15.1, pinned by version and by the digest of the multi-platform
# index: Node 16 is no longer maintained, and a moving tag would hide the
# version in service. Change the version, the digest and .nvmrc together.
#
# Two stages: the build one has the development dependencies (TypeScript,
# nodemon...); the image served has the runtime ones and dist only.
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build

# Arguments

#ARG PORT=4000
#ARG DB_HOST
#ARG DB_DATABASE=VariamosDB
#ARG DB_PORT=5432
#ARG DB_SSL=true
#ARG DB_USER
#ARG DB_PASSWORD

# Enviroment Vars

#ENV PORT=${PORT}
#ENV DB_HOST=${DB_HOST}
#ENV DB_DATABASE=${DB_DATABASE} 
#ENV DB_PORT=${DB_PORT}
#ENV DB_SSL=${DB_SSL}
#ENV DB_USER=${DB_USER} 
#ENV DB_PASSWORD=${DB_PASSWORD}

# update packages
#RUN apk update

# create root application folder
WORKDIR /variaMosLenguageService

# copy configs to /variaMosLenguageService folder
COPY package*.json ./
COPY tsconfig.json ./

# COPY dist/ ./dist

# Installs exactly the versions of package-lock.json; no package needs
# its install scripts.
RUN npm ci --ignore-scripts
# RUN npm install -g typescript
# RUN npm i --save-dev @types/node

# copy source code to /variaMosLenguageService/src folder
COPY ./ . 

# # check files list
# RUN ls -a

RUN npm run build

FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33

WORKDIR /variaMosLenguageService

COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY --from=build /variaMosLenguageService/dist ./dist

# Express hides the stack trace of its errors (a malformed JSON body, for
# one) only in production mode. "set NODE_ENV=..." in package.json sets
# nothing under sh.
ENV NODE_ENV=production


# RUN groupadd veryhigh -g 1516583083
# RUN useradd -r -u 1516583083 -g veryhigh veryhigh
# RUN touch file-with-high-id
# RUN chown veryhigh:veryhigh file-with-high-id

#RUN chown -R root:root /home
#RUN chown -R root:root /var

EXPOSE 4000

# Runs as the unprivileged user of the image: the service writes nothing
# to disk and only reads the public key mounted for it.
USER node

CMD [ "npm", "start" ]
