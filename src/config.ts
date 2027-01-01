import { readFileSync } from "node:fs";
import type { ClientConfig } from "pg";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

function port(name: string, fallback: number): number {
  const value = Number(process.env[name] || fallback);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`${name} must be a port number`);
  }
  return value;
}

export const httpPort = port("PORT", 3000);

// TLS is always on, and the certificate and hostname are always checked
// (the same as sslmode=verify-full).
export const dbConfig: ClientConfig = {
  host: required("DB_HOST"),
  port: port("DB_PORT", 5432),
  database: required("DB_NAME"),
  user: required("DB_USER"),
  password: required("DB_PASSWORD"),
  ssl: { ca: readFileSync(required("DB_SSL_CA_FILE"), "utf8"), rejectUnauthorized: true },
  connectionTimeoutMillis: 3000,
};
