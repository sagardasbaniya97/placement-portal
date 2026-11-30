# Placement Portal

Evidence-based campus placement portal built with Next.js, Prisma 7 and PostgreSQL.

## Roles

| Role | How it is created | What it can do |
| --- | --- | --- |
| **Student** | Public sign-up (`/register`) | Profile, resume, skills and proofs, eligibility, apply to drives, preparation planner |
| **Placement Cell (ADMIN)** | Created by a Placement Head, or `npm run create-admin` | Verify academics, record assessments, review proofs, manage drives, skills, requirements and applications |
| **Recruiter** | Public request (`/register/recruiter`), **approved by the Placement Head** | Post drives for their own company (need approval), set skill requirements, review applicants and their resumes, shortlist / select / reject |
| **Placement Head** | `npm run create-admin` (first one), then via Staff Accounts | Everything the Placement Cell can do, plus: approve recruiters, approve recruiter drives, create/disable staff accounts, placement reports and CSV export |

Drives posted by recruiters are hidden from students until the Placement Head approves them. Recruiters only see applicants of their own company's drives.

## Local setup

```bash
npm install
cp .env.example .env        # fill DATABASE_URL and SESSION_SECRET
npx prisma migrate deploy   # or: npx prisma migrate dev
npm run create-admin        # create the first Placement Head
npm run dev
```

## Deploy on Vercel

1. Create a Postgres database (Neon, Supabase or Vercel Postgres). Copy the **pooled** connection string; if the provider also gives a **direct** one, keep it for `DIRECT_URL`.
2. Push this project to GitHub and import it in Vercel (framework: Next.js, nothing else to configure).
3. In **Settings -> Environment Variables** add:
   - `DATABASE_URL` - pooled connection string
   - `DIRECT_URL` - (optional) direct connection string, used only for migrations
   - `SESSION_SECRET` - random string of 32+ characters (`openssl rand -base64 48`)
4. Deploy. The `vercel-build` script runs `prisma generate`, `prisma migrate deploy` and `next build`, so the database schema is updated automatically.
5. Create the first Placement Head against the production database:
   ```bash
   DATABASE_URL="<production url>" STAFF_EMAIL=head@college.edu \
   STAFF_PASSWORD='a-long-password' STAFF_ROLE=PLACEMENT_HEAD npm run create-admin
   ```
   Then log in at `/login?as=head`.

## Deploy with Docker / Self-Hosted

1. Build the image (no database credentials are needed at build time):
   ```bash
   docker build -t placement-portal .
   ```
2. Apply database migrations once against your PostgreSQL database:
   ```bash
   DATABASE_URL="postgresql://..." npx prisma migrate deploy
   ```
3. Run the container with runtime environment variables:
   ```bash
   docker run -d -p 3000:3000 \
     -e DATABASE_URL="postgresql://..." \
     -e SESSION_SECRET="your-32-plus-char-secret" \
     placement-portal
   ```
   A health check endpoint is available at `GET /api/health`.

Notes:
- Resumes are stored in the database and limited to 4 MB (Vercel request bodies are capped at 4.5 MB).
- Login rate limiting is in memory, so it is per serverless instance. For stricter protection put a WAF rule or a shared store (e.g. Upstash Redis) in front.
- Use separate databases for Preview and Production environments, because every deployment runs migrations.
- Edit `src/lib/config.ts` to set your college name.
