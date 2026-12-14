#### PWA, Local HTTPS & Client Storage Architecture

Because the production stack serves traffic over HTTPS using a locally generated self-signed certificate (`proxy/certs/selfsigned.crt`), Chromium isolates TLS verification for installed PWAs. Without trusting the local certificate, the browser blocks Service Worker offline caching and shows a certificate warning when returning from external 42 OAuth redirects (`https://localhost:8443/api/auth/oauth/42/callback`).

##### Local HTTPS Certificate Setup
To test the full PWA (installability, offline mode, and 42 OAuth login) over `https://localhost:8443` without warnings:

1. Run `make up` (generates `proxy/certs/selfsigned.crt` if missing).
2. Open Google Chrome and navigate to `chrome://certificate-manager`.
3. Go to **Local certificates** → **Custom** → **Installed by you**.
4. Under **Trusted Certificates**, click **Import** and select `proxy/certs/selfsigned.crt`.
5. Restart Chrome completely before opening `https://localhost:8443` and installing the PWA.

> **Note:** `http://localhost:8080` is kept open for basic local testing without HTTPS, though 42 OAuth callbacks require HTTPS (`:8443`). Existing certificates in `proxy/certs/` are preserved across `make clean` so you do not need to re-import them after rebuilding containers.

##### Client Storage & Offline Cache Lifecycle
To balance **XSS security** with **offline-first availability**, browser storage is separated into three layers:

* **`HttpOnly` & `Secure` Cookies (`access_token`, `refresh_token`):** Store session JWTs inaccessible to JavaScript, sent automatically by the browser on same-origin HTTPS requests.
* **Cache Storage (`workbox-precache-v2` & `api-offline-cache`):** Managed by the Workbox Service Worker. `workbox-precache-v2` caches static app assets (HTML, JS, CSS, icons) for offline loading, while `api-offline-cache` caches `200 OK` JSON responses from `/api/*` (such as `GET /api/auth/me`) using a `NetworkFirst` strategy (JWT cookies are never cached).
* **In-Memory React State (`AuthContext`):** Holds the active `user` object in memory for immediate UI rendering.

On **Logout**, the backend expires the `HttpOnly` cookies (`Max-Age=0`), React resets the in-memory `user` state, and the frontend executes `await caches.delete('api-offline-cache')`—purging cached user data while keeping `workbox-precache-v2` intact so the PWA still loads offline.
