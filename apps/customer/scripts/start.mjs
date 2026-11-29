import { cpSync } from "node:fs";

cpSync(".next/static", ".next/standalone/apps/customer/.next/static", { recursive: true });
process.env.HOSTNAME = process.env.CUSTOMER_BIND ?? "127.0.0.1";
await import("../.next/standalone/apps/customer/server.js");
