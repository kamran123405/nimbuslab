# NimbusLab Architecture Diagram

```mermaid
flowchart LR
    people[Admin and tenant users]
    browser[Web browser<br/>Next.js UI]

    subgraph vercel[ Vercel · Next.js application ]
        pages[App Router pages<br/>/login · /console]
        proxy[Request proxy<br/>refreshes Supabase session cookies]
        api[Serverless REST route handlers<br/>/api/hosts · /api/vms · /api/billing · /api/events]
        health[Public GET /health<br/>roll number · problem · deployed commit]
    end

    subgraph supabase[ Supabase ]
        auth[Supabase Auth<br/>email and password · user sessions]
        db[(PostgreSQL)]
        rls[Row Level Security<br/>tenant membership and admin access]
        rpc[Transactional database functions<br/>VM placement and lifecycle · capacity snapshot · placement policy]
        schema[Application data<br/>tenants · memberships · hosts · OS images<br/>VMs · VM events · system settings]
    end

    github[GitHub repository<br/>main branch]

    people --> browser
    browser --> pages
    browser <-->|sign in · session cookies| auth
    browser -->|page and API requests| proxy
    proxy -->|verified session| pages
    proxy -->|verified session| api
    api -->|session-scoped SSR client| rls
    rls --> db
    db --> schema
    api -->|authorized operations| rpc
    rpc -->|transaction and capacity locks| db
    browser -->|public status request| health

    github -.->|source for production deployment| vercel
```

## Request and data flow

1. Users open the Next.js interface hosted on Vercel. Sign-in uses Supabase Auth; the session is carried in secure cookies.
2. The Next.js request proxy refreshes Supabase sessions for console, login, and API requests. Server-rendered pages and API handlers use the session-scoped Supabase server client.
3. API handlers verify the signed-in user and load their NimbusLab memberships. PostgreSQL Row Level Security applies the same tenant and administrator boundaries to database access.
4. VM create, start, stop, terminate, and migration operations use transactional database functions. These functions lock host capacity and write lifecycle events as part of the operation.
5. PostgreSQL stores tenants, memberships, hosts, OS images, VMs, lifecycle events, and the placement policy. Billing is calculated by the application from recorded VM usage.
6. `GET /health` is public and returns the configured roll number, problem number, and deployed commit SHA.

## Deployment and configuration

The production application is hosted at [nimbuslab-nine.vercel.app](https://nimbuslab-nine.vercel.app). The source is in [kamran123405/nimbuslab](https://github.com/kamran123405/nimbuslab); Vercel deploys the repository's production source. The current Vercel project uses manual deployments rather than automatic Git-triggered deployments.

The browser and server clients use `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. A service-role key is not exposed to the browser. If Supabase configuration is absent, the console falls back to read-only sample data.

## Related endpoints

- Health: [https://nimbuslab-nine.vercel.app/health](https://nimbuslab-nine.vercel.app/health)
- Application: [https://nimbuslab-nine.vercel.app](https://nimbuslab-nine.vercel.app)
- API endpoint details: [README.md](README.md#api-routes)
