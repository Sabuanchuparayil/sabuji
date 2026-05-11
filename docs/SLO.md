# Service Level Objectives (SLOs)

## Overview

This document defines the Service Level Objectives for the Sabuji platform. SLOs are targets for the performance and reliability of our services.

## Service Definitions

### 1. API Gateway (BFF / Next.js)

| SLI | Target | Measurement Window |
|-----|--------|-------------------|
| Availability | 99.9% | Rolling 30 days |
| P50 Latency | < 200ms | Rolling 7 days |
| P95 Latency | < 800ms | Rolling 7 days |
| P99 Latency | < 2000ms | Rolling 7 days |
| Error Rate | < 0.1% | Rolling 24 hours |

### 2. Auth Service

| SLI | Target | Measurement Window |
|-----|--------|-------------------|
| Availability | 99.95% | Rolling 30 days |
| P95 Latency (login) | < 500ms | Rolling 7 days |
| P95 Latency (token refresh) | < 200ms | Rolling 7 days |
| Error Rate | < 0.05% | Rolling 24 hours |

### 3. Social Service (Publishing)

| SLI | Target | Measurement Window |
|-----|--------|-------------------|
| Availability | 99.9% | Rolling 30 days |
| Publish Success Rate | > 99% | Rolling 7 days |
| P95 Publish Latency | < 10s | Rolling 7 days |
| Webhook Delivery Rate | > 99.5% | Rolling 7 days |

### 4. AI Services (clients-service AI endpoints)

| SLI | Target | Measurement Window |
|-----|--------|-------------------|
| Availability | 99.5% | Rolling 30 days |
| P95 Latency | < 30s | Rolling 7 days |
| Error Rate (AI failures) | < 2% | Rolling 24 hours |

### 5. Database (PostgreSQL)

| SLI | Target | Measurement Window |
|-----|--------|-------------------|
| Availability | 99.99% | Rolling 30 days |
| P95 Query Latency | < 100ms | Rolling 7 days |
| Connection Pool Utilization | < 80% | Rolling 1 hour |

### 6. Background Jobs (BullMQ)

| SLI | Target | Measurement Window |
|-----|--------|-------------------|
| Job Success Rate | > 99% | Rolling 24 hours |
| P95 Job Processing Time | < 60s | Rolling 7 days |
| Queue Depth (publish) | < 1000 | Real-time |
| Dead Letter Queue Size | < 100 | Rolling 24 hours |

## Error Budget Policy

- **Error budget**: 100% - SLO target (e.g., 99.9% availability = 0.1% error budget)
- **Budget exhaustion actions**:
  1. At 50% consumed: Increase alerting sensitivity
  2. At 75% consumed: Freeze non-critical deployments
  3. At 100% consumed: All hands on incident response

## Alerting Thresholds

| Alert Level | Condition | Response Time |
|------------|-----------|---------------|
| P1 (Critical) | SLO breach > 5 minutes | < 15 minutes |
| P2 (High) | Error budget burn rate > 10x | < 1 hour |
| P3 (Medium) | Error budget burn rate > 2x | < 4 hours |
| P4 (Low) | Single SLI degradation | Next business day |

## Measurement Tools

- **Metrics**: Prometheus / Railway metrics
- **Logs**: Pino JSON logs → log aggregator
- **Traces**: OpenTelemetry (when enabled)
- **Uptime**: External ping monitoring
- **Error tracking**: Sentry

## Review Cadence

- **Weekly**: Review SLI dashboards, error budget consumption
- **Monthly**: SLO review meeting, adjust targets if needed
- **Quarterly**: Comprehensive SLO audit, stakeholder alignment
