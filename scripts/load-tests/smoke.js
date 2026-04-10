/**
 * k6 smoke test for Sabuji API.
 * Run: k6 run scripts/load-tests/smoke.js
 *
 * Environment variables:
 *   BASE_URL  - The base URL of the application (default: http://localhost:3000)
 *   AUTH_TOKEN - A valid JWT token for authenticated endpoints
 */
import http from "k6/http";
import { check, sleep, group } from "k6";
import { Rate, Trend } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const AUTH_TOKEN = __ENV.AUTH_TOKEN || "";

const errorRate = new Rate("errors");
const healthLatency = new Trend("health_latency");

export const options = {
  stages: [
    { duration: "30s", target: 5 },
    { duration: "1m", target: 10 },
    { duration: "30s", target: 20 },
    { duration: "1m", target: 20 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<2000"],
    http_req_failed: ["rate<0.05"],
    errors: ["rate<0.1"],
  },
};

function authHeaders() {
  return AUTH_TOKEN
    ? { Authorization: `Bearer ${AUTH_TOKEN}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

export default function () {
  group("Health checks", () => {
    const res = http.get(`${BASE_URL}/api/auth/health`);
    healthLatency.add(res.timings.duration);
    check(res, {
      "auth health 200": (r) => r.status === 200,
    }) || errorRate.add(1);
  });

  group("Public endpoints", () => {
    const plans = http.get(`${BASE_URL}/api/plans`);
    check(plans, {
      "plans 200": (r) => r.status === 200,
      "plans has data": (r) => {
        try {
          return JSON.parse(r.body).length > 0;
        } catch {
          return false;
        }
      },
    }) || errorRate.add(1);
  });

  if (AUTH_TOKEN) {
    group("Authenticated: Dashboard", () => {
      const clients = http.get(`${BASE_URL}/api/clients`, {
        headers: authHeaders(),
      });
      check(clients, {
        "clients 200 or 401": (r) => r.status === 200 || r.status === 401,
      }) || errorRate.add(1);
    });

    group("Authenticated: Notifications", () => {
      const notifs = http.get(`${BASE_URL}/api/notifications`, {
        headers: authHeaders(),
      });
      check(notifs, {
        "notifications responsive": (r) => r.status < 500,
      }) || errorRate.add(1);
    });
  }

  sleep(1);
}

export function handleSummary(data) {
  return {
    stdout: JSON.stringify(
      {
        total_requests: data.metrics.http_reqs.values.count,
        avg_duration_ms: Math.round(data.metrics.http_req_duration.values.avg),
        p95_duration_ms: Math.round(data.metrics.http_req_duration.values["p(95)"]),
        error_rate: data.metrics.http_req_failed.values.rate,
        passed: data.root_group.checks.every((c) => c.passes > 0 && c.fails === 0),
      },
      null,
      2,
    ),
  };
}
