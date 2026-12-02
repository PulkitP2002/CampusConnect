# CampusConnect API on Render

This folder is the service root for the Flask API.

## Deploy

Create a Render **Web Service** from this folder (or set the repository's Root Directory to `backend`). The included `render.yaml` sets the build command, Gunicorn start command, and health check.

Add these environment variables in the Render service settings:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`

The values are available from the Supabase project settings. Do not upload `.env`; it is excluded by `.gitignore`.

## Run locally

```sh
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Fill in the Supabase values in .env, then run:
gunicorn app:app
```

The service listens on the port supplied by Render. The root endpoint `/` returns a basic health response.
