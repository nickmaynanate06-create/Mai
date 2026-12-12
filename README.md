# MAI — Free Autonomous Research Build

This is a phone-friendly upgrade for the existing MAI project. It adds a free multi-query research endpoint, source links, a report vault and local notes.

## What this version does
- Runs up to three searches for a mission using DuckDuckGo's public HTML search.
- Falls back to Wikipedia's public search API when web search returns no results.
- Collects up to 12 unique HTTPS source leads and their available snippets.
- Stores recent reports in SQLite on the server and saves reports/notes in browser localStorage.
- Provides an installable, responsive PWA interface for Android.
- Keeps model-backed `/chat` and `/plan` endpoints optional; they still require a provider key.

## Important limitations
- Free research mode is not a trained language model. It does not deeply read every article, verify claims, or independently retrain model weights.
- It runs when the user starts a mission; it does not run continuously in the background or while the phone is off.
- Render's free service filesystem may be ephemeral and free services may sleep. Browser-saved reports remain on that device/browser; server history may reset after a restart/redeploy.
- Public `/research` is rate-limited to five requests per IP per minute in each server process. Add proper authentication and a persistent database before broad public use.
- Research snippets are leads, not authoritative conclusions. Open primary sources and cross-check important findings.

## Deploy on Render
1. Replace the matching files in your GitHub repository with these files.
2. Keep `requirements.txt` compatible with FastAPI, Uvicorn, Pydantic and python-dotenv (the research engine itself uses only Python's standard library).
3. Use a Web Service with build command `pip install -r requirements.txt` and start command `uvicorn app:app --host 0.0.0.0 --port $PORT`.
4. Set a strong `MAI_API_TOKEN` environment variable if you later use `/chat` or `/plan`.
5. Do not add a paid `MODEL_API_KEY` for free research mode. The `/research` endpoint does not need it.
6. Open the deployed site over HTTPS on Android Chrome. Use the browser menu → **Add to Home screen** or **Install app**.

If the frontend and API are deployed on different hosts, set the API base URL in browser local storage under `mai.api.v1` to the API's HTTPS origin. Same-origin deployment needs no setting.
