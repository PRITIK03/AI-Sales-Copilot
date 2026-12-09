# Deploy Relay

Relay ships as a React/TypeScript frontend built by Vite, a FastAPI backend, and a persistent SQLite database. The production stack serves the built app through Nginx with a Caddy HTTPS gateway. Only ports 80 and 443 are exposed. The backend and database stay inside the Compose network and named volume.

The UI opens in live research mode. **Try a sample** is an optional product walkthrough with explicitly fictional results; it never substitutes sample data for failed live research.

## What you need

- A Linux server with Docker Engine and the Compose plugin, and a hostname pointing to that server.
- Ports 80 and 443 reachable from the internet. Caddy obtains and renews certificates when DNS and networking are correct. [Caddy HTTPS requirements](https://caddyserver.com/docs/automatic-https#for-public-domain-names)
- An OpenRouter key, a chosen model, a Tavily key, and a private workspace access key of at least 32 characters. NewsAPI, email, and CRM are optional.

## Configure on the server

From the `sales-copilot` directory, copy the templates **only when the destination files do not already exist**:

```bash
test -f .env.production || cp .env.production.example .env.production
test -f backend/.env || cp backend/.env.example backend/.env
chmod 600 .env.production backend/.env
```

Edit `.env.production`:

```dotenv
APP_DOMAIN=research.your-domain.com
ACME_EMAIL=you@your-domain.com
```

Use only a hostname for `APP_DOMAIN`, without a scheme, path, port, or wildcard. Edit `backend/.env` privately and set `APP_API_KEY`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, and `TAVILY_API_KEY`. Generate the workspace key with a password manager or `python3 -c 'import secrets; print(secrets.token_urlsafe(32))'`. Pick and validate a model before enabling live usage; the development fallback model is not a reliability commitment.

The production stack sets `APP_ENV=production`, the database path, and the HTTPS allowed origin. Never put provider secrets in `VITE_*` variables or the frontend. Both environment files are Git-ignored. `docker compose config` can expand secrets into output: use **`config --quiet`** for validation.

## Build and start

```bash
docker compose --env-file .env.production -f docker-compose.production.yml config --quiet
docker compose --env-file .env.production -f docker-compose.production.yml up -d --build --wait --wait-timeout 180
docker compose --env-file .env.production -f docker-compose.production.yml ps
```

Open your HTTPS hostname and use **Workspace setup** to enter the workspace access key. It is held in tab memory; refreshing requires reconnecting. The frontend never receives provider keys. Run one real company research request and inspect its evidence before opening access to others. Live research consumes provider credits.

From the repository root, on a machine with Node 22.12+:

```bash
node scripts/smoke-deployment.mjs https://research.your-domain.com
```

This checks the built frontend, security headers, compression, caching, API protection, and a public fictional sample stream. It does not call paid providers or send outreach. Provider configuration status is not proof that a credential or model works.

## Updates and recovery

Deploy a reviewed, tested revision with the same `up -d --build --wait` command. Hashed assets receive long caching; HTML is revalidated to discover a new release. SSE is unbuffered through both proxies. [Nginx cache-header behavior](https://nginx.org/en/docs/http/ngx_http_headers_module.html#expires)

The named volumes `relay_backend-data`, `relay_caddy-data`, and `relay_caddy-config` survive container replacement. Do not use `down --volumes` for updates. Back up SQLite with its online backup API, or stop the backend before backing up the entire database volume (including WAL files). Store encrypted backups outside the server and test restoration. Keep the previous reviewed revision available for rollback.

Container logs rotate at 10 MB with three files per service. Add external uptime monitoring for `/healthz` and `/api/health`, provider budget alerts, and disk/volume monitoring. Health checks detect frontend/backend availability; they do not validate AI factuality, provider quotas, or complete queued jobs after restart.

## Scope and validation

This is a single-workspace deployment. A shared workspace key is not per-user authentication. Background jobs and rate limits are in-process, and SQLite is intended for one backend instance. Before serving independent customers or scaling horizontally, add identity/authorization, a durable job queue, a shared database, and load tests. See [architecture limits](ARCHITECTURE.md#deployment-limits).

CI includes a production-container smoke job that builds the images, checks the reverse proxy, validates the production Compose configuration, and validates the Caddyfile. Check the CI result for the exact revision being deployed. Docker is unavailable in the current Windows development environment; container execution is verified by that CI job, while real TLS issuance, provider access, backups, and workload capacity still need validation on the deployment host. Pushing source to GitHub does not publish a production site.
