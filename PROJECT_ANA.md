# Revisión de módulos asociados a Ana

## Resumen

Los tres módulos revisados tienen implementación técnica en el repositorio. La revisión confirma varios componentes en ejecución, pero no permite atribuir su autoría individual a Ana. También se detectó una discrepancia menor en el límite de tamaño de las imágenes.

## 1. Monitoreo con Prometheus y Grafana — Módulo mayor, 2 puntos

**Estado: implementado y comprobado en ejecución.**

- NestJS registra métricas HTTP y de proceso y expone `/metrics` mediante `prom-client`.
- Prometheus está configurado para consultar el backend y cAdvisor cada 5 segundos.
- Grafana y Prometheus se despliegan con Docker Compose, con dashboards provisionados.
- Durante la comprobación, `/metrics` devolvió métricas de proceso y HTTP. Prometheus informó que los targets `backend` y `cadvisor` estaban `up`, y Grafana respondió correctamente.

Referencias: [`backend/src/metrics/`](./backend/src/metrics/), [`monitoring/`](./monitoring/).

## 2. Subida de archivos con Multer — Módulo menor, 1 punto

**Estado: implementada e integrada, con una discrepancia en el límite exacto.**

- El backend recibe archivos con Multer y valida el contenido mediante `file-type` (magic numbers), además de filtrar extensiones.
- La subida del avatar requiere autenticación y se integra con el perfil.
- `ImageDropzone` permite seleccionar o arrastrar imágenes y comprueba el tipo MIME y el tamaño antes de enviarlas.
- **Discrepancia:** el frontend permite archivos de exactamente 2 MiB, mientras que el límite del backend es 2 MiB menos 1 byte. Por tanto, un archivo que pasa la validación del frontend puede ser rechazado por el backend.

La implementación y el flujo se revisaron en el código y compilaron correctamente. No se realizó una subida real autenticada durante esta revisión.

Referencias: [`backend/src/files/`](./backend/src/files/), [`backend/src/users/users.controller.ts`](./backend/src/users/users.controller.ts), [`frontend/src/components/ImageDropzone.tsx`](./frontend/src/components/ImageDropzone.tsx), [`frontend/src/pages/Profile.tsx`](./frontend/src/pages/Profile.tsx).

## 3. Framework web y configuración base — Módulo mayor compartido, 2 puntos

**Estado: implementado; la configuración y los servicios principales se comprobaron.**

- El frontend y el backend tienen Dockerfiles multi-etapa.
- Nginx sirve la aplicación y configura el proxy para la API y WebSockets, además del servicio de archivos subidos.
- El despliegue de producción está definido en Docker Compose.
- La configuración de Compose pasó la validación. En ejecución, Nginx respondió con HTTP 200 tanto por HTTP como por HTTPS, y el backend figuraba saludable.

Referencias: [`frontend/Dockerfile`](./frontend/Dockerfile), [`backend/Dockerfile`](./backend/Dockerfile), [`frontend/nginx.conf`](./frontend/nginx.conf), [`docker-compose-prod.yml`](./docker-compose-prod.yml).

## Atribución y puntuación

La implementación en el repositorio no demuestra por sí sola quién escribió o defendió cada módulo. Además, el [`README.md`](./README.md) actual atribuye Prometheus/Grafana y Docker/HTTPS a `aboussem`, y las subidas de archivos al equipo. Por ello, la atribución individual a Ana y el reparto del módulo compartido deben contrastarse con el dossier técnico o la matriz oficial.

Los valores listados suman **5 puntos brutos** (2 + 1 + 2). El total de **4 puntos personales** solo corresponde si el módulo compartido de 2 puntos se acredita como 1 punto a cada integrante.

## Validaciones realizadas

- Build del backend: correcto.
- Build del frontend: correcto; Vite mostró una advertencia porque el Node local (20.18) es inferior a la versión recomendada. La imagen de producción usa Node 22.
- Validación de configuración Docker Compose: correcta para producción y monitoreo.
- Comprobación en ejecución: backend saludable, endpoint `/metrics` operativo, targets de Prometheus `up`, Grafana saludable y respuestas HTTP/HTTPS 200 de Nginx.
- No se encontraron pruebas automatizadas específicas para métricas o subida de archivos.

