# Cambio de avatar desde Profile: explicación paso a paso

## El problema original

Al seleccionar una imagen en el dropzone, `Profile.tsx` llamaba enseguida al
endpoint `POST /api/users/avatar`. El servidor no solo recibía el archivo:
también guardaba su URL como avatar del usuario. Por eso otros usuarios podían
ver la foto nueva antes de pulsar **Save changes**.

La vista previa local y el cambio guardado en el servidor son dos cosas
diferentes:

- **Vista previa:** solo sirve para mostrar cómo quedaría la foto en esta
  pantalla.
- **Guardar el avatar:** envía el archivo al backend, que actualiza el perfil
  compartido.

## Cómo funciona ahora

### 1. Se elige un archivo

`ImageDropzone` valida el formato (JPG o PNG) y el tamaño (máximo 2 MB). Después
avisa a `Profile.tsx` mediante `onFileSelect`.

En `Profile.tsx`, ese callback ahora:

1. Guarda el archivo en `pendingAvatar`, en el estado de React.
2. Crea una URL temporal con `URL.createObjectURL(file)` para mostrar la
   vista previa.
3. **No hace ninguna petición al backend.**

Por tanto, el avatar guardado sigue siendo el mismo mientras no se confirme.

### 2. Se puede revisar o cancelar la selección

La vista previa aparece tanto en el dropzone como en el avatar de la página.
La URL temporal es solo del navegador; no se ha subido ni guardado en el
servidor.

Si se pulsa la «X» del dropzone, `onFileClear` avisa a `Profile.tsx`. Este borra
`pendingAvatar` y la vista previa vuelve al avatar guardado. Así, al pulsar
**Save changes**, no se envía la selección cancelada.

El dropzone se mantiene montado aunque se oculte con **Close avatar picker**.
Eso conserva la selección y permite volver a abrirlo para quitarla o
reemplazarla.

### 3. Se pulsa **Save changes**

`saveProfile` realiza las operaciones en este orden:

1. Envía los campos del perfil (`username`, `email` y `bio`) con
   `PATCH /api/users/me`.
2. Solo si hay un archivo en `pendingAvatar`, llama a `uploadAvatar`.
3. `uploadAvatar` envía el archivo con `POST /api/users/avatar`. En ese momento
   el backend guarda el avatar y los demás usuarios empiezan a verlo.
4. Se actualiza el perfil local y se refresca la sesión para que otros lugares
   de la interfaz, como la barra de navegación, muestren la foto nueva.
5. Se elimina el estado pendiente y se cierra el selector.

Mientras se guarda, el botón queda desactivado y muestra **Saving...**, para
evitar envíos duplicados.

### 4. Si ocurre un error

- Si falla `PATCH /api/users/me`, se muestra el error y el archivo seleccionado
  sigue pendiente.
- Si se guardan los campos del perfil pero falla la subida del avatar, se indica
  que el perfil se guardó pero el avatar no. El archivo sigue pendiente para
  poder volver a pulsar **Save changes**.

Las dos peticiones son secuenciales, no una transacción atómica: si falla la
subida del avatar, los campos del perfil podrían haberse guardado igualmente.

## Qué archivos participan

- [`Profile.tsx`](./frontend/src/pages/Profile.tsx): mantiene el archivo
  pendiente, muestra la vista previa y decide cuándo llamar al backend.
- [`ImageDropzone.tsx`](./frontend/src/components/ImageDropzone.tsx): valida y
  previsualiza la imagen; `onFileClear` permite cancelar la selección.
- El backend no necesitó cambios: el endpoint de subida sigue guardando el
  avatar cuando recibe la petición. La diferencia es que ahora se llama al
  pulsar **Save changes**, no al elegir el archivo.

## Alcance

Este cambio cubre la selección y subida de un nuevo archivo desde el dropzone.
El botón **Remove avatar** sigue usando la petición de borrado inmediatamente;
no está integrado en el guardado diferido descrito aquí.

## Comprobaciones realizadas

- `npm run build --prefix frontend`
- `cd frontend && npx tsc --noEmit`

Ambas comprobaciones terminaron correctamente. Vite mostró advertencias sobre
la versión de Node instalada y el tamaño de un bundle, pero no impidieron la
compilación.
