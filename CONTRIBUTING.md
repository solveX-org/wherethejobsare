# Contributing

Thanks for helping improve WhereTheJobsAre.

## Setup

Follow "Run the full stack locally" in the [README](README.md). For frontend-only work, point `NEXT_PUBLIC_API_URL` at a running API.

## Before opening a pull request

- Frontend: `cd frontend && npx tsc --noEmit && npm run build` must pass.
- Backend: the API must start (`python main.py`) and any new migration must apply with `alembic upgrade head`.
- Keep changes focused: one fix or feature per pull request.
- If you change how a metric is calculated, update the methodology page (`frontend/src/app/methodology/page.tsx`).

## Secrets

Never commit `.env`, `.env.local`, API keys or database files. Use the `.env.example` files for new settings.

## Reporting bugs

Open an issue with the page or API route, what you expected, and what happened. Screenshots help for UI problems.
