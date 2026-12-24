# ATLAS frontend (Revansh Protocol theme)

A browser front end for Atlas Core. It has a lock screen, a module hub and eight modules: Chat, Voice, Vision, Gesture, Memory, Agents, Tools and Settings. The look is a green and brass HUD in the style of a Revansh-era console.

Built with React 19, Vite, TypeScript, Tailwind CSS and framer-motion. Hand gestures use MediaPipe in the browser.

## Quick start

```bash
npm install
cp .env.example .env        # set VITE_ATLAS_API_URL if Atlas Core is not on 127.0.0.1:8080
npm run dev                 # http://127.0.0.1:5173
```

On the lock screen, enter the Atlas Core address and the access token, then Connect. Without a server, choose **Enter demo mode**. Demo mode gives canned replies and says so on every screen.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Type check, then production build into `dist/` |
| `npm run build:single` | One self-contained HTML file in `dist-single/index.html` (no separate asset files) |
| `npm run preview` | Serve `dist/` on 127.0.0.1:4173 |
| `npm run typecheck` | TypeScript check only |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit and component tests (jsdom) |

## Configuration

Only one variable is needed:

- `VITE_ATLAS_API_URL`: base URL of Atlas Core, no trailing slash.

Never put a token or provider key in a `VITE_` variable. Those values are written into the browser bundle. The access token is typed into the lock screen and kept in session storage for the tab only. It is never written to local storage.

## Running Atlas Core locally

From the Atlas Core project folder:

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
export DATABASE_URL=sqlite:///./data/atlas.db
export API_TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(32))')"
export CORS_ORIGINS='["http://127.0.0.1:5173"]'
.venv/bin/uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8080
```

Use the same `API_TOKEN` on the lock screen. Keep it out of files you commit.

## Modules

- **Chat**: conversations kept in this browser, provider choice, optional saved memory.
- **Voice**: browser speech recognition and speech output, with a text fallback.
- **Vision**: a picture from the camera or a file, with a question. Needs the vision engine on the server.
- **Gesture**: hand tracking with MediaPipe. Only a gesture name and a confidence number go to the server. The camera image stays in the browser.
- **Memory**: list, add, edit and delete what Atlas may remember.
- **Agents**: list and create named assistants (needs the settings permission on the server).
- **Tools**: run the tools the server allows (needs the tools permission on the server).
- **Settings**: provider, server status, permissions (read only here) and display options.

Keys 1 to 9 jump to a module from the hub (9 opens the command console). ` or Ctrl+K opens the console, ? shows the shortcut list. Escape goes back to the hub. Arrow keys and Enter work in the menu without a camera.

## Testing status

Checked automatically: type check, lint, 62 unit and component tests (Vitest, jsdom), production build and single-file build.

Checked by hand in a headless desktop browser in demo mode: boot sequence, hub, command console and chat at desktop width, and hub and console at phone width (390 px). Not checked: a live Atlas Core server, tablet width, the menu and gesture screens.

Not tested yet: the camera and microphone in a real browser, MediaPipe hand tracking in a real browser, and a live language model. Treat those parts as unproven until someone runs them on a real machine.

## Layout

- `src/api/`: HTTP client for Atlas Core, types, demo replies.
- `src/screens/`: one file per module, plus the lock screen and hub.
- `src/components/`: HUD frame, dock, status bar and visual effects.
- `src/lib/`: hand tracking, gestures, menu navigation, speech, sessions, preferences.
- `tests/`: Vitest tests.

See `THIRD_PARTY.md` for dependencies and licences.

## Command centre hub and cursor

- The start screen is the REVANSH PROTOCOL command centre: a ring of nine modules around a live reactor core, with system and activity panels. Arrow keys or Tab move the selection, Enter or 1 to 9 opens a module, and Home and End jump to the ends.
- The pointer is drawn by our own small reticle (src/components/CustomCursor.tsx). It locks on to buttons and links, changes shape over text fields, and only runs with a desktop mouse or trackpad. It turns off with reduced motion or low effects.
- Gesture control is still a separate screen and is not part of the new hub yet.
