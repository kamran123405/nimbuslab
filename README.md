# NimbusLab

## Overview

NimbusLab simulates multi-tenant infrastructure, VM placement, lifecycle operations, and event-based cloud billing.

## System parameters and configuration location

All Problem 1 capacity and pricing values are defined in `src/lib/config.ts`:

| Setting | Value |
| --- | ---: |
| Hosts | 4 |
| Physical cores per host | 16 |
| RAM per host | 32 GB |
| CPU overcommit | 1.5× |
| Virtual CPU capacity per host | 24 vCPU |
| vCPU rate | ₹3 per vCPU-hour |
| RAM rate | ₹0.50 per GB-hour |
| Default placement | Best-Fit |

The database migration seeds four hosts, four OS images, four example tenants, and the Best-Fit policy. RAM is not overcommitted.

## Architecture and cloud services

Vercel is the PaaS host for the Next.js UI and serverless REST API. It keeps the app stateless and deploys both layers from one repository. Supabase is the managed backend PaaS: Supabase Auth handles sessions and its PostgreSQL database persists tenants, memberships, hosts, images, VMs, settings, and immutable lifecycle events. PostgreSQL RLS scopes tenant data, while transactional RPCs lock the host pool for capacity changes. Object storage is not needed because NimbusLab stores no user-uploaded files.

![NimbusLab architecture](public/architecture.png)

Editable Mermaid version: [architecture digram.md](<architecture digram.md>).

## Zero-cost declaration

The project uses the Vercel Hobby and Supabase Free plans and does not use paid add-ons. No payment card or paid resource is required by this repository. Free-plan quotas and availability limits still apply; review the provider dashboards before changing plans.

## Scaling to 800 users

The web tier is stateless and can scale horizontally. For 800 users, keep tenant filters and pagination on every list, retain the included foreign-key and event-time indexes, use Supabase connection pooling for any direct Postgres workloads, and load-test representative concurrent VM operations. Increase database and compute capacity only after checking current provider quotas and obtaining approval for any paid plan.

## Local setup, API, and environment variables

1. Install Node.js 20.9 or later and run `npm install` in this directory.
2. Create a separate Supabase project, then copy `.env.example` to `.env.local` and fill in the values below.
3. Run `supabase/migrations/202612260001_nimbuslab.sql` in the new project's SQL Editor.
4. In Supabase Auth, provision an administrator and tenant users. Add each user to `public.memberships` using the instructions below. Public sign-up is not provided by the app.
5. Run `npm run dev` and open `http://localhost:3000`. Without Supabase variables, the console runs in read-only sample preview mode.

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | For persistence/auth | URL of the dedicated NimbusLab Supabase project |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | For persistence/auth | Supabase publishable/anon client key; never use a service-role key here |
| `ROLL_NO` | For submission | Full roll number returned by `GET /health` |
| `COMMIT_SHA` | Optional locally | Local commit shown by `GET /health`; Vercel supplies its deployed commit automatically |

The public publishable key is intended for browser use. Tenant isolation depends on the RLS policies in the migration; do not disable them or put a Supabase service-role key in `NEXT_PUBLIC_*` variables.

### API routes

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Public roll number, problem number, and deployed commit SHA |
| `GET /api/hosts` | Host capacity snapshot |
| `GET /api/tenants` | Tenants visible to the signed-in user |
| `GET /api/vms` | Tenant-scoped VM inventory |
| `POST /api/vms` | Create a running VM and place it transactionally |
| `POST /api/vms/:id/start` | Start a stopped VM on its assigned host or reject with the exact capacity reason |
| `POST /api/vms/:id/stop` | Stop a running VM and release its capacity |
| `POST /api/vms/:id/terminate` | Terminate a VM and retain its billing history |
| `POST /api/vms/:id/migrate` | Admin-only live migration to a fitting host |
| `PATCH /api/admin/placement-policy` | Admin-only Best-Fit/First-Fit selection |
| `GET /api/billing` | Billing totals for the signed-in user's visible tenants |
| `GET /api/tenants/:id/bill` | Billing total and line items for one authorized tenant |
| `GET /api/vms/:id/events` | Lifecycle history for an authorized VM |
| `GET /api/events` | Latest tenant-visible events |

Create VM request JSON: `{ "name": "ml-training-01", "tenantId": "<tenant UUID>", "imageId": "ubuntu-2404", "vcpu": 4, "ramGb": 8 }`. Migration request JSON: `{ "targetHostId": "host-02" }`. Error responses include specific validation, permission, conflict, or capacity reasons.

After creating users in Supabase Auth, assign the administrator to the operations tenant and assign each tenant account to one tenant. Replace the email strings with the exact emails created in Auth:

```sql
insert into public.memberships (user_id, tenant_id, role)
select u.id, t.id, 'admin'
from auth.users u cross join public.tenants t
where u.email = 'admin@example.edu' and t.slug = 'operations'
on conflict (user_id, tenant_id) do update set role = excluded.role;

insert into public.memberships (user_id, tenant_id, role)
select u.id, t.id, 'tenant'
from auth.users u cross join public.tenants t
where u.email = 'tenant-one@example.edu' and t.slug = 'ai-lab'
on conflict (user_id, tenant_id) do update set role = excluded.role;
```

For a second tenant account, repeat the tenant insert with a different user email and tenant slug. Never reuse a password from another project; share evaluator credentials only through the submission channel requested by the organizers.

## Important links

- Live app: [nimbuslab-nine.vercel.app](https://nimbuslab-nine.vercel.app)
- Health check: [nimbuslab-nine.vercel.app/health](https://nimbuslab-nine.vercel.app/health)
- GitHub repository: [kamran123405/nimbuslab](https://github.com/kamran123405/nimbuslab)
- Vercel project: NimbusLab (Hobby)
- Supabase project: [NimbusLab](https://supabase.com/dashboard/project/bngsqmbzqdcexaawyurs) (schema, Auth users, and tenant memberships configured)

## Work and AI declaration

NimbusLab was developed with AI assistance for planning, implementation, and review. The project owner is responsible for reviewing, running, and submitting the final work.
