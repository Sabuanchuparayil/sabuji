/**
 * k6 stress test for Sabuji API — tests under peak load.
 * Run: k6 run scripts/load-tests/stress.js
 */
import http from "k6/http";
import { check, sleep, group } from "k6";
import { Rate } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const AUTH_TOKEN = __ENV.AUTH_TOKEN || "";

const errorRate = new Rate("errors");

export const options = {
  stages: [
    { duration: "1m", target: 20 },
    { duration: "2m", target: 50 },
    { duration: "2m", target: 100 },
    { duration: "1m", target: 100 },
    { duration: "2m", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<5000", "p(99)<10000"],
    http_req_failed: ["rate<0.1"],
  },
};

function authHeaders() {
  return AUTH_TOKEN
    ? { Authorization: `Bearer ${AUTH_TOKEN}`, "Content-Type": "application/json" }
    : { "Content-Type": "application/json" };
}

export default function () {
  group("Health probes", () => {
    const res = http.get(`${BASE_URL}/api/auth/health`);
    check(res, { "health OK": (r) => r.status === 200 }) || errorRate.add(1);
  });

  group("Plans listing", () => {
    const res = http.get(`${BASE_URL}/api/plans`);
    check(res, { "plans OK": (r) => r.status === 200 }) || errorRate.add(1);
  });

  group("Login rate limit test", () => {
    const res = http.post(
      `${BASE_URL}/api/auth/login`,
      JSON.stringify({ email: "loadtest@example.com", password: "wrong" }),
      { headers: { "Content-Type": "application/json" } },
    );
    check(res, {
      "login rejects gracefully": (r) => r.status === 401 || r.status === 429,
    }) || errorRate.add(1);
  });

  if (AUTH_TOKEN) {
    group("Client list under load", () => {
      const res = http.get(`${BASE_URL}/api/clients`, {
        headers: authHeaders(),
      });
      check(res, { "clients responsive": (r) => r.status < 500 }) || errorRate.add(1);
    });
  }

  sleep(0.5);
}
