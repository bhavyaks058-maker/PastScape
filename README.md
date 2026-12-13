# PastScape

PastScape is a Flask and SQLite heritage and tourism guide to Kolar district, Karnataka.

## Run locally

1. Install Python 3.10 or later.
2. From this directory, create and activate a virtual environment:

   ```powershell
   py -m venv .venv
   .venv\Scripts\Activate.ps1
   ```

3. Install dependencies and start the app:

   ```powershell
   pip install -r requirements.txt
   py app.py
   ```

4. Open http://127.0.0.1:5000.

SQLite is initialized automatically in `instance/pastscape.sqlite3` on first run. Set `PASTSCAPE_DATABASE` to use another database path and `PASTSCAPE_SECRET_KEY` to configure the Flask session key for deployment.
The development server uses port `5000` by default; set `PASTSCAPE_PORT` if that port is already in use.

The map uses Leaflet and OpenStreetMap tiles; page typography and destination photography are loaded from their respective external CDNs.

## Administrator access

There is no default administrator account. Before the first launch, configure both `PASTSCAPE_ADMIN_USERNAME` and `PASTSCAPE_ADMIN_PASSWORD` in the process environment. The password must be at least 12 characters; it is stored as a Werkzeug password hash. The administrator is created once, and subsequent application starts do not overwrite the account.

For a local PowerShell session:

```powershell
$env:PASTSCAPE_ADMIN_USERNAME = "pastscape-admin"
$env:PASTSCAPE_ADMIN_PASSWORD = "<choose-a-strong-password-of-12-or-more-characters>"
$env:PASTSCAPE_SECRET_KEY = "<set-a-long-random-secret-for-stable-sessions>"
.\.venv\Scripts\python.exe app.py
```

Open `/admin` to sign in. Use a secrets manager or protected environment configuration in deployment rather than committing credentials. Enable `PASTSCAPE_COOKIE_SECURE=1` when serving over HTTPS. Uploaded images accept JPEG, PNG and WebP files up to 8 MB and are stored in `static/uploads/`. Review feedback and archive contributions before approving them for public display.

## Pages and features

- Discover destinations and filter by search term or category.
- Open destination details with historical context, culture, architecture, visitor information, photo credits and sources.
- Use **Explore Kolar** (`/explore-kolar`) or the compatible `/map` route to search, filter and select destinations.
- Request browser location permission for local straight-line distance estimates; location is not saved by the app.
- Preview routes between verified map points and open the selected place-name stops in Google Maps for directions.
- Read district history, cultural context, festival notes and travel guidance.
- Browse the destination gallery.
- Submit a contact message, stored in the local SQLite database.
- Save browser-local favorites, listen to destination audio guides, search editorial content, and create approximate multi-day trip plans.
- Review credited imagery and submit community stories to the moderated heritage archive.
- Use the administrator dashboard to manage destination records and translations, festival events, gallery images, feedback, and archive contributions.

Destination records are stored in SQLite and include source links. OpenStreetMap features are cited for map points; locality-only points are labelled approximate. Destinations without a verified point remain searchable and use place-name directions rather than fabricated coordinates. Photo credits and licenses are shown on destination pages. Confirm opening times, access conditions and local event dates before travelling.
