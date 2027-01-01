import Fastify from "fastify";
import type { Pool } from "pg";

const STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;
type Status = (typeof STATUSES)[number];

type NewOrder = { customerName: string; item: string; quantity: number };

const COLUMNS = `id, customer_name AS "customerName", item, quantity, status,
  created_at AS "createdAt", updated_at AS "updatedAt"`;

// "\\S" rejects values that are only spaces.
const text = { type: "string", minLength: 1, maxLength: 200, pattern: "\\S" };
const idParams = {
  type: "object",
  properties: { id: { type: "integer", minimum: 1, maximum: 2147483647 } },
  required: ["id"],
};

export function buildApp(db: Pool) {
  const app = Fastify({ logger: true });

  // Process only. A database outage must not make Kubernetes restart the pod.
  app.get("/healthz", { logLevel: "warn" }, async () => ({ status: "ok" }));

  app.get("/readyz", { logLevel: "warn" }, async (req, reply) => {
    try {
      await db.query("SELECT 1");
      return { status: "ready" };
    } catch (err) {
      req.log.error(err, "readiness check failed");
      return reply.code(503).send({ status: "not ready" });
    }
  });

  app.get("/api/orders", async () => {
    const { rows } = await db.query(`SELECT ${COLUMNS} FROM orders ORDER BY id DESC LIMIT 100`);
    return rows;
  });

  app.get<{ Params: { id: number } }>(
    "/api/orders/:id",
    { schema: { params: idParams } },
    async (req, reply) => {
      const { rows } = await db.query(`SELECT ${COLUMNS} FROM orders WHERE id = $1`, [req.params.id]);
      return rows[0] ?? reply.code(404).send({ message: "Order not found" });
    },
  );

  app.post<{ Body: NewOrder }>(
    "/api/orders",
    {
      schema: {
        body: {
          type: "object",
          properties: {
            customerName: text,
            item: text,
            quantity: { type: "integer", minimum: 1, maximum: 10000 },
          },
          required: ["customerName", "item", "quantity"],
        },
      },
    },
    async (req, reply) => {
      const { customerName, item, quantity } = req.body;
      const { rows } = await db.query(
        `INSERT INTO orders (customer_name, item, quantity) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
        [customerName.trim(), item.trim(), quantity],
      );
      return reply.code(201).send(rows[0]);
    },
  );

  app.patch<{ Params: { id: number }; Body: { status: Status } }>(
    "/api/orders/:id",
    {
      schema: {
        params: idParams,
        body: {
          type: "object",
          properties: { status: { type: "string", enum: STATUSES } },
          required: ["status"],
        },
      },
    },
    async (req, reply) => {
      const { rows } = await db.query(
        `UPDATE orders SET status = $2, updated_at = now() WHERE id = $1 RETURNING ${COLUMNS}`,
        [req.params.id, req.body.status],
      );
      return rows[0] ?? reply.code(404).send({ message: "Order not found" });
    },
  );

  // Don't send database error text to clients. Fastify still logs it.
  app.setErrorHandler<Error & { statusCode?: number }>((err, req, reply) => {
    const code = err.statusCode ?? 500;
    if (code >= 500) req.log.error(err);
    return reply.code(code).send({ message: code >= 500 ? "Internal server error" : err.message });
  });

  return app;
}
