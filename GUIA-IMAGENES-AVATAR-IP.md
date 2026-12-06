# Avatares e imágenes al acceder al sitio por IP

Esta guía sirve para diagnosticar por qué no aparecen los avatares o las imágenes subidas al abrir la aplicación desde otro ordenador usando la IP del servidor.

## Configuración de producción

Con [docker-compose-prod.yml](./docker-compose-prod.yml), el puerto HTTPS del host se enlaza al puerto `443` del contenedor Nginx. Por defecto es `8443:443`; si se define `HTTPS_PORT`, se usa ese puerto del host.

La configuración actual ya sirve los archivos subidos por HTTPS:

- El backend escribe en `/app/uploads`.
- El servicio `nginx` monta el mismo volumen Docker en `/usr/share/nginx/uploads`.
- [frontend/nginx.conf](./frontend/nginx.conf) tiene `location /uploads/` con un `alias` a `/usr/share/nginx/uploads/`.
- El backend devuelve rutas relativas, por ejemplo `/uploads/avatars/nombre-del-archivo.jpg`.
- En producción, el frontend puede usar esa ruta relativa: el navegador la solicita desde el mismo host y puerto donde abrió la aplicación.

Por tanto, si se entra por `https://<IP_DEL_SERVIDOR>:8443`, una imagen debería solicitarse desde una URL como:

```text
https://<IP_DEL_SERVIDOR>:8443/uploads/avatars/nombre-del-archivo.jpg
```

No se debe configurar `VITE_API_URL` como `http://localhost:3000` para producción: `localhost` apuntaría al ordenador de cada visitante. El Compose de producción no pasa actualmente `VITE_API_URL` al build del frontend, y el valor vacío permite usar rutas relativas.

## Diagnóstico en el navegador

1. Abre las herramientas de desarrollador del navegador y selecciona **Network/Red**.
2. Recarga la página y busca la petición de una imagen o avatar.
3. Comprueba la **Request URL** y el código de estado:

| Resultado | Qué indica |
| --- | --- |
| La URL contiene `localhost` | El frontend se compiló o configuró con una URL local. En producción, elimina esa configuración y recompila el frontend. |
| La URL es `https://<IP>:8443/uploads/...` y responde `404` | Comprueba que el archivo exista en el volumen que ve el backend y en el que ve Nginx. |
| Responde `200`, pero no se muestra | Comprueba la consola del navegador, el formato del archivo y si el navegador bloquea la petición por un problema de certificado HTTPS. |
| La petición apunta a otro host o puerto | Revisa la configuración del frontend y que estés usando la dirección pública de la instancia. |

Con un certificado autofirmado, el navegador debe aceptar primero el certificado del servidor. Para una prueba desde la terminal se puede usar `curl -k`, que omite la validación del certificado; no es una recomendación para el uso normal del navegador.

## Comprobar el archivo y el volumen en producción

Sustituye `<IP_DEL_SERVIDOR>` y el nombre del archivo por los valores reales. Ejecuta los comandos de Compose desde el directorio del proyecto y usando el mismo archivo Compose con el que se levantó la aplicación:

```bash
docker compose -f docker-compose-prod.yml exec backend ls -l /app/uploads/avatars
docker compose -f docker-compose-prod.yml exec nginx ls -l /usr/share/nginx/uploads/avatars
curl -k -I "https://<IP_DEL_SERVIDOR>:8443/uploads/avatars/<archivo>"
```

Si `HTTPS_PORT` tiene otro valor, usa ese puerto en la URL de `curl`.

- **El archivo no aparece en el backend:** no se subió a esta instancia de producción o se guardó en otro almacenamiento. Vuelve a subirlo desde esta instancia.
- **Aparece en el backend, pero no en Nginx:** los contenedores no están montando el mismo volumen o se levantaron con proyectos Compose distintos. Verifica los volúmenes configurados en `docker-compose-prod.yml` y usa el mismo proyecto Compose.
- **Aparece en ambos y `curl` devuelve `404`:** compara la ruta solicitada con el nombre y la ubicación del archivo. Comprueba también los logs/configuración del contenedor Nginx.
- **`curl` devuelve `200`:** el servidor sí entrega la imagen; revisa la URL solicitada y los errores de la pestaña Network/Consola del navegador.

Los volúmenes Docker son locales a cada máquina. No se comparten automáticamente entre el ordenador de quien visita la aplicación y el servidor. El archivo debe existir en el almacenamiento del servidor donde se ejecutan el backend y Nginx.

## Si se está usando Docker Compose de desarrollo

[docker-compose-dev.yml](./docker-compose-dev.yml) usa por defecto:

```text
VITE_API_URL=http://localhost:3000
```

Eso funciona cuando el navegador está en el mismo ordenador que Docker, pero no cuando otra persona abre la aplicación desde su propio ordenador: para ese navegador, `localhost` es su propio equipo.

Para acceder al backend de desarrollo directamente desde otra máquina, define en el `.env` usado por Compose las direcciones accesibles de la máquina que ejecuta Docker:

```dotenv
VITE_API_URL=http://<IP_DEL_SERVIDOR>:3000
FRONTEND_URL=http://<IP_DEL_SERVIDOR>:8080
```

`VITE_API_URL` permite al navegador solicitar la API y las imágenes al backend publicado en el puerto `3000`. `FRONTEND_URL` debe coincidir con el origen del frontend (`http://<IP_DEL_SERVIDOR>:8080`) para que el backend autorice las peticiones del navegador mediante CORS. Después, reinicia los servicios de desarrollo para que Compose aplique los valores.

En desarrollo, el backend usa un montaje de la carpeta `backend` del proyecto; en producción, se usa el volumen `uploads_data`. Los archivos subidos en un modo no aparecen automáticamente en el otro.

## Recompilar el frontend de producción

Si en Network la petición apunta a `localhost`, asegúrate de que no haya una configuración de Vite en el frontend que establezca esa URL. Luego recompila y recrea el servicio Nginx:

```bash
docker compose -f docker-compose-prod.yml build nginx
docker compose -f docker-compose-prod.yml up -d --force-recreate nginx
```

La variable `VITE_API_URL` se incorpora al frontend durante el build; cambiar una variable del contenedor después de compilar no cambia el JavaScript ya generado. Para el despliegue actual, lo recomendado es dejarla sin definir y usar rutas relativas.
