# ordertrail-backend

Orders API for OrderTrail: Node.js, TypeScript, Fastify and PostgreSQL.

To run the whole app, see `local/README.md` in `ordertrail-infra`.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/orders` | Newest 100 orders |
| POST | `/api/orders` | Create: `customerName`, `item`, `quantity` |
| GET | `/api/orders/:id` | One order |
| PATCH | `/api/orders/:id` | Change `status`: pending, processing, shipped, delivered or cancelled |
| GET | `/healthz` | Process is up. Use for liveness |
| GET | `/readyz` | Database answers. Use for readiness |

## Configuration

| Variable | Default | |
|---|---|---|
| `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | none | Required |
| `DB_SSL_CA_FILE` | RDS bundle, in the image | CA certificate that signed the database's certificate |
| `DB_PORT` | 5432 | |
| `PORT` | 3000 | |

Database connections always use TLS and check the certificate and hostname.

## Migrations

SQL files in `migrations/`, applied in order by a separate command from the same image:

```bash
node dist/migrate.js
```

The server never runs them. Run them before deploying the version that needs them.

## Build

```bash
docker build --platform linux/amd64 -t ordertrail-backend .
```
