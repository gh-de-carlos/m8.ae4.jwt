# M8 AE4 Utilizando JWT (JSON Web Token)

Por:   
Carlos Pizarro Morales.

## Contexto

En este ejercicio, aprenderás a implementar un sistema de autenticación utilizando JSON Web Tokens (JWT) en una aplicación Node.js con Express. Esta actividad te permitirá entender cómo generar y verificar tokens JWT para autenticar a los usuarios, además de cómo proteger rutas utilizando JWT en una API REST.

## Instrucciones

### 1. Instalación de dependencias necesarias

- Inicializa un proyecto Node.js:
- Instala las siguientes dependencias:
    - express: Framework web para Node.js.
    - jsonwebtoken: Librería para crear y verificar JWT.
    - ~~body-parser~~: Middleware para parsear el cuerpo de las peticiones HTTP. **NOTA:** Ya no es necesario "instalar". Solo declarar su uso.

### 2. Configuración básica de Express

- Crea un archivo server.js (o index.js) y configura un servidor básico con Express.
- Asegúrate de configurar el middleware body-parser para manejar las peticiones JSON:

### 3. Implementación de la ruta de registro de usuario

- Crea una ruta `POST /register` que permita a un usuario registrarse. Este proceso debe:
    - Recibir los datos del usuario (por ejemplo, email y password).
    - Guardar el usuario en una base de datos ~~simulada (puedes usar un array o un objeto simple para este ejercicio).~~ **NOTA:** Se utilizará una bd real.
    - Responder con un mensaje de éxito.

### 4. Implementación de la ruta de inicio de sesión

- Crea una ruta POST /login que permita a un usuario iniciar sesión. Este proceso debe:
    - Recibir el email y password del usuario.
    - Verificar que el usuario exista (busca en el objeto o array de usuarios).
    - Si las credenciales son correctas, generar un JWT usando jsonwebtoken y devolverlo en la respuesta.
- El token debe contener:
    - El email del usuario (o userId si lo prefieres).
    - Un tiempo de expiración (puedes configurarlo como 1 hora).

### 5. Protección de rutas con JWT

- En el servidor, protege la ruta GET /profile utilizando el middleware authenticateJWT:
    - Crea una ruta protegida `GET /profile` que solo pueda ser accedida si el usuario ha iniciado sesión y tiene un JWT válido.
    - Utiliza un middleware que verifique el JWT en el Header `Authorization`. Si el token es válido, la solicitud continuará. Si no, devolverá un error `401 (Unauthorized)`.
- El middleware debe verificar el token de la siguiente forma:
    - *Acá iba info que se perdió en los confines del universo...o de un mal creador de contenido Moodle*
 
### 6. Pruebas de funcionamiento

- **Registro**: Realiza una solicitud `POST /register` con el email y password. El servidor debe almacenar el usuario y devolver un mensaje de éxito.
- **Inicio de sesión**: Realiza una solicitud `POST /login` con las credenciales correctas. El servidor debe devolver un token JWT.
- **Acceso protegido**: Realiza una solicitud `GET /profile` con el token JWT en el encabezado Authorization. El servidor debe permitir el acceso si el token es válido, de lo contrario, debe responder con un error 401 o 403.

### 7. Manejo de errores

- Asegúrate de que el servidor maneje adecuadamente los casos de error, como:
    - Usuario no encontrado.
    - Contraseña incorrecta.
    - Token no válido o expirado.
    - Falta de token en la solicitud.

## Notas

### Sobre la implementación

1. El único cambio importante que haré es que utilizaré una base de datos para almacenar los usuarios. Tiene una tabla:
    - usuarios: con las credenciales de cada nuevo usuario registrado
    - logger: con otra tabla entrete para registar sus login/logout.
2. Además, usaré `bcrypt` para hashear las claves del usuario antes de almacenarlas en la bd, con un factor de trabajo de `12` como se recomienda actualmente para sistemas web.
3. Se mantienen las rutas sugeridas porque son la amplia convención pero es importante enseñar que no son estrictamente RESTful y se utilizan más bien porque son el estandar *de facto*.

### Flujo de implementación

#### JORNADA 1

```bash
# Creamos el directorio y navegamos a él.
mkdir m8.ae4.jwt
cd m8.ae4.jwt

# Inicializamos el proyecto. 
npm init

# Creamos la infraestructura base.
mkdir .devutils

# Esta parte la hago transfiriendo estos recursos
# directamente desde un directorio con templates
# que he creado para este fin. Contiene:
# .env  .env.example  server.js  .gitignore  .nvmrc
cp mi_ruta_personal/* .

# Ahora, inicializo el repo
git init

# Creo la bd para el proyecto (sii, sin bd es fome)
sudo -u postgres psql -c "CREATE DATABASE m8_ae4_jwt WITH OWNER=tu_usuario;"

# Versión si usas el user postgres para todo:
sudo -u postgres psql -c "CREATE DATABASE m8_ae4_jwt;"

# Actualizar .env y .env.example cambiando los valores
# incorrectos y agregando JWT_SECRET para el token.

# Instalamos los paquetes necesarios
npm i express jsonwebtoken bcryptjs dotenv pg

# Creamos los directorios necesarios para hacer esto bien
# No se si serán necesarios más controllers, no quiero 
# hacer de esto un overkill pero tampoco tan al lote como
# para meterlo todo en un par de archivos
mkdir config controllers routes
```