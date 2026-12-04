# Amigo (working name): social media learning platform

## How to reuse this file
Paste it into a new chat or keep it as `README.md` in the repository. Then ask, for example: "Using this plan, help me with Phase 1."

## Idea and goals
A social media platform built for my own education, as an advanced learning project. I want to learn:
- how platforms like Facebook work and how their systems are designed
- how large amounts of traffic are handled
- optimizations for better UX
- Docker, Kubernetes and related technologies

**Constraint:** the whole build should be free.

## Approach
Start with a modular monolith, measure it under load, then split out services in this order: media, notifications, chat, feed.

## Architecture
```
Web app (Next.js)
      |
CDN and gateway (Cloudflare, Nginx or Traefik)
      |
API (NestJS, TypeScript)
   |            |                |
PostgreSQL    Redis         Event queue (Redpanda or NATS)
                                 |
                      Workers (images, notifications)
```

## Free stack
Limits as checked on 4 December 2026. Recheck before relying on them.

| Need | Choice | Limit or catch |
| --- | --- | --- |
| Server | Oracle Cloud Always Free (Arm) | 2 OCPU, 12 GB RAM, 200 GB disk; idle VMs can be reclaimed; capacity may be unavailable |
| Database | PostgreSQL in own container | I handle backups and replicas |
| Database fallback | Neon | 1 GB per project, 100 CU-hours a month |
| Images and video | Cloudflare R2 | 10 GB, 1M writes, 10M reads a month, free egress |
| CDN, DNS, TLS | Cloudflare free plan | A custom domain normally costs money |
| Monitoring | Prometheus, Grafana, Loki | Uses VM memory |
| Load testing | k6 | Run locally |

Cloud sign-ups may ask for a card. Check first and set billing alerts.

## Image upload flow
1. API checks the user and returns a short-lived presigned URL.
2. Browser uploads directly to R2.
3. Worker verifies file type, strips location metadata, creates WebP or AVIF sizes.
4. Database stores the object key; CDN serves the file.

## Secure login
- Build basic login once to learn it, then move to Keycloak (OpenID Connect). Keycloak needs a good share of memory.
- Argon2id password hashing
- Short-lived access tokens; rotating refresh tokens in HttpOnly, Secure, SameSite cookies
- Google or GitHub sign-in, then passkeys and authenticator-app 2FA
- Rate limiting, CSRF and XSS protection
- Permission checks on every request
- No secrets in Git
- Use test accounts and fake data

## Docker and Kubernetes
1. Docker Compose: multi-stage builds, non-root images, health checks, volumes, networks
2. Local Kubernetes (k3d or kind): Deployments, Services, Ingress, ConfigMaps, Secrets, probes, resource limits, autoscaling
3. Cloud: k3s on the Oracle VM (one machine is not highly available)
4. Helm, then Terraform

## CI/CD
1. Pull request: lint, type checks, unit and integration tests
2. GitHub Actions scans dependencies and images (Trivy)
3. Merge: build Arm and x86 images, push to GitHub Container Registry
4. Update the version in deployment files
5. Argo CD rolls out; revert the commit to roll back

Standard GitHub-hosted runners are free for public repositories.

## Scaling
**News feed:** build fan-out on write and fan-out on read, compare them, then use a hybrid (push for normal accounts, pull for very popular ones).

| Problem | Technique |
| --- | --- |
| Slow queries | Indexes, EXPLAIN ANALYZE, cursor pagination |
| Too many reads | Redis cache, read replica |
| Too many connections | PgBouncer |
| Slow requests | Queues, background workers |
| Duplicate or lost events | Idempotency keys, retries, outbox pattern |
| Traffic spikes | Rate limiting, load balancing, autoscaling |
| Chat and notifications | WebSockets, Redis pub/sub |
| Search | PostgreSQL full-text, later OpenSearch |
| Very large tables | Partitioning, then study sharding |

## UX
Optimistic likes, skeleton screens, infinite scroll with virtualisation, lazy-loaded responsive images, offline caching.

## Testing
Seed about a million fake posts. Before and after each change, record p95 latency, error rate and requests per second.

## Roadmap
Estimated 6-8 months part-time.

| Phase | Weeks | Build | Done when |
| --- | --- | --- | --- |
| 1. Core | 1-5 | Login, profiles, posts, follow, feed, Compose | Runs with one command |
| 2. Media and delivery | 6-9 | R2 uploads, image worker, CI, deployment | A merge deploys automatically |
| 3. Performance | 10-14 | Redis, indexes, hybrid feed, k6, dashboards | Before and after numbers exist |
| 4. Real time | 15-19 | Chat, notifications, queue, search | Events survive a worker restart |
| 5. Kubernetes | 20-26 | k3d, Helm, autoscaling, Argo CD, k3s | Killing a pod causes no visible outage |
| 6. Advanced | 27+ | Split services, tracing, replica, failure drills, backups | Database restored from backup |

## First week
- [ ] Create a public GitHub repository with `web`, `api`, `worker`, `infra` folders
- [ ] Design the data model: users, follows, posts, comments, likes, media
- [ ] Run PostgreSQL, Redis and the API with Docker Compose
- [ ] Add one test and one GitHub Actions workflow
