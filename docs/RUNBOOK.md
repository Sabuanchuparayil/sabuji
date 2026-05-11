# Operations Runbook

## Quick Reference

### Service URLs (Production)

| Service | Internal URL | Health Check |
|---------|-------------|--------------|
| Auth | `AUTH_SERVICE_URL` | `/health` |
| Platform | `PLATFORM_SERVICE_URL` | `/health` |
| Clients | `CLIENTS_SERVICE_URL` | `/health` |
| Social | `SOCIAL_SERVICE_URL` | `/health` |
| Intelligence | `INTELLIGENCE_SERVICE_URL` | `/health` |
| BFF (Next.js) | Public domain | `/api/health` |

### Critical Environment Variables

```bash
# Required for all services
DATABASE_URL=postgresql://...
JWT_SECRET=<64-char-hex>
ENCRYPTION_KEY=<64-char-hex>

# Required in production
NODE_ENV=production
REDIS_URL=redis://...
```

---

## Incident Response Procedures

### INC-001: Service Unavailable (5xx errors)

**Symptoms**: HTTP 500/502/503 errors, health checks failing

**Immediate Actions**:
1. Check service logs: `railway logs -s <service>`
2. Verify database connectivity: `SELECT 1` via psql
3. Check Redis connectivity (if applicable)
4. Review recent deployments

**Escalation Path**: On-call engineer → Tech Lead → CTO

**Resolution Steps**:
```bash
# Restart service
railway service restart -s <service>

# Check database connections
SELECT count(*) FROM pg_stat_activity WHERE state = 'active';

# Roll back if recent deployment
railway rollback -s <service>
```

### INC-002: Authentication Failures

**Symptoms**: Users cannot log in, 401 errors on all requests

**Immediate Actions**:
1. Verify JWT_SECRET is set correctly
2. Check auth-service logs for errors
3. Verify database is accessible

**Resolution Steps**:
```bash
# Check JWT_SECRET is present
echo $JWT_SECRET | wc -c  # Should be 64

# Check auth-service health
curl https://<auth-service-url>/health

# Verify user exists
psql $AUTH_DATABASE_URL -c "SELECT id, email FROM \"auth\".\"User\" WHERE email = '<user-email>';"
```

### INC-003: Content Publishing Failures

**Symptoms**: Scheduled posts not publishing, publish jobs failing

**Immediate Actions**:
1. Check social-service logs
2. Verify Redis/BullMQ is running
3. Check platform connection tokens

**Resolution Steps**:
```bash
# Check queue depth
redis-cli LLEN bull:publish:waiting

# Check failed jobs
redis-cli LRANGE bull:publish:failed 0 10

# Verify platform tokens are valid
psql $SOCIAL_DATABASE_URL -c "SELECT id, platform, tokenExpiresAt FROM \"social\".\"PlatformConnection\" WHERE tokenExpiresAt < NOW();"
```

### INC-004: High Latency / Performance Degradation

**Symptoms**: Slow response times, timeouts

**Immediate Actions**:
1. Check database query performance
2. Review memory/CPU usage
3. Check for N+1 queries in logs

**Resolution Steps**:
```bash
# Check slow queries
psql $DATABASE_URL -c "SELECT query, calls, mean_time FROM pg_stat_statements ORDER BY mean_time DESC LIMIT 10;"

# Check connection pool
psql $DATABASE_URL -c "SELECT count(*), state FROM pg_stat_activity GROUP BY state;"

# Check Redis memory
redis-cli INFO memory | grep used_memory_human
```

### INC-005: AI Service Failures

**Symptoms**: AI features returning errors, 503 responses

**Immediate Actions**:
1. Check AI API key validity
2. Verify credit balance
3. Check fallback providers

**Resolution Steps**:
```bash
# Test Claude API
curl -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  https://api.anthropic.com/v1/messages \
  -d '{"model":"claude-sonnet-4-6","max_tokens":10,"messages":[{"role":"user","content":"test"}]}'

# Check agency credits
psql $PLATFORM_DATABASE_URL -c "SELECT id, name, aiCredits FROM \"platform\".\"Agency\" WHERE aiCredits < 100;"
```

---

## Maintenance Procedures

### Database Migrations

```bash
# 1. Create backup
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d).sql

# 2. Run migrations
pnpm run db:migrate:auth
pnpm run db:migrate:platform
pnpm run db:migrate:clients

# 3. Verify
pnpm run db:migrate:status:all
```

### Cache Invalidation

```bash
# Clear all Redis cache
redis-cli FLUSHDB

# Clear specific pattern
redis-cli KEYS "plan-limits:*" | xargs redis-cli DEL
```

### Log Rotation / Cleanup

```bash
# Clean up old token denylist entries
psql $AUTH_DATABASE_URL -c "DELETE FROM \"auth\".\"TokenDenylist\" WHERE \"expiresAt\" < NOW();"

# Clean up old refresh tokens
psql $AUTH_DATABASE_URL -c "DELETE FROM \"auth\".\"RefreshToken\" WHERE \"expiresAt\" < NOW();"

# Clean up old prospect scans
psql $PLATFORM_DATABASE_URL -c "DELETE FROM \"platform\".\"ProspectScan\" WHERE \"createdAt\" < NOW() - INTERVAL '90 days';"
```

---

## Scaling Guidelines

### Horizontal Scaling Triggers

| Metric | Threshold | Action |
|--------|-----------|--------|
| CPU > 80% for 5 min | Add instance | Auto-scale or manual |
| Memory > 85% | Add instance | Auto-scale or manual |
| Request queue > 1000 | Add instance | Check Redis first |
| DB connections > 80% pool | Optimize queries | Add read replica |

### Vertical Scaling Triggers

| Service | Current | Scale Up To |
|---------|---------|-------------|
| Auth | 1 vCPU, 512MB | 2 vCPU, 1GB |
| Social | 1 vCPU, 1GB | 2 vCPU, 2GB |
| Clients | 2 vCPU, 2GB | 4 vCPU, 4GB |
| PostgreSQL | 2 vCPU, 4GB | 4 vCPU, 8GB |

---

## Contacts

| Role | Contact | Hours |
|------|---------|-------|
| On-Call Engineer | PagerDuty | 24/7 |
| Tech Lead | [Email] | Business hours |
| DBA | [Email] | Business hours |
| CTO | [Email] | Escalation only |

---

## Post-Incident

After every P1/P2 incident:
1. Create incident report within 24 hours
2. Schedule blameless post-mortem within 1 week
3. Track action items to completion
4. Update runbook with new learnings
