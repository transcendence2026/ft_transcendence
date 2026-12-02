#### PWA & Local HTTPS Certificate Setup

Because the production stack serves traffic over HTTPS using a locally generated self-signed certificate (`proxy/certs/selfsigned.crt`), Chromium isolates TLS verification for installed PWAs. Without trusting the local certificate, the browser blocks Service Worker offline caching and shows a certificate warning when returning from external 42 OAuth redirects (`https://localhost:8443/api/auth/oauth/42/callback`).

To test the full PWA (installability, offline mode, and 42 OAuth login) over `https://localhost:8443` without warnings:

1. Run `make up` (generates `proxy/certs/selfsigned.crt` if missing).
2. Open Google Chrome and navigate to `chrome://certificate-manager`.
3. Go to **Local certificates** → **Custom** → **Installed by you**.
4. Under **Trusted Certificates**, click **Import** and select `proxy/certs/selfsigned.crt`.
5. Restart Chrome completely before opening `https://localhost:8443` and installing the PWA.

Note: `http://localhost:8080` is also kept open for basic local PWA testing without HTTPS, though 42 OAuth callbacks default to HTTPS `:8443`. Running `make clean` removes `proxy/certs/`, so a newly generated certificate must be re-imported on the next `make up`.