# Skakia

Skakia is a cross-platform desktop chess application built with Tauri 2 (Rust backend) and Vue 3 + TypeScript (frontend). It integrates the Stockfish engine, Lichess/Chess.com APIs, and SQLite for local storage.

## Commands

All commands use `bun` as the package manager.

```bash
# Development
bun run dev              # Start Vite dev server (port 1420)
bun tauri dev            # Start full Tauri app with hot-reload
bun run dev:worktree     # Same, isolated per git worktree (see Parallel worktrees)

# Building
bun run build            # TypeScript check + Vite build
bun tauri build          # Full desktop app build

# Code quality (run fmt, lint and types:check before committing; all three also cover workspace packages)
bun run fmt              # Format with oxfmt
bun run fmt:check        # Check formatting only
bun run lint             # Lint with oxlint (auto-fix)
bun run lint:check       # Lint check without fixes
bun run types:check      # TypeScript type checking

# Testing
bun run test:unit        # Run Vitest unit tests (app and workspace packages)
bun run test:bench       # Run benchmarks

# Rust (run in src-tauri/; CI runs these too and fails on clippy warnings)
cargo fmt
cargo clippy --no-default-features --all-targets
cargo test --no-default-features

# Database
bun run db:gen:types     # Regenerate TypeScript types from the migrations
```

## Architecture

### Frontend (`src/`)

- `components/` — `ui/` holds the shadcn-vue components, `base/` generic ones of our own. The rest is grouped by feature: `game/` is the board with its side panel (moves, engine, Explorer), `games/` the lists of Lichess and Chess.com games.
- `pages/` — File-based routing. Each `.vue` file maps to a route automatically via `vue-router/vite`. Every page renders inside the app shell, `components/AppLayout.vue`.
- `composables/` — Core reactive logic lives here. Key composables:
  - `useGame` — active game state and move management
  - `useGameTree` — PGN tree navigation and variation handling
  - `useChessground` — chessground board rendering/interaction
  - `useEvaluation` — real-time Stockfish evaluation of the current position
  - `useDatabaseSetting` — persists a single setting to the SQLite database (accounts and tokens). Preferences such as board colors live in the `useSettings` store, which uses localStorage.
- `stores/` — Pinia stores for cross-component state, e.g. `useLichess`, `useChessDotCom`, `useSettings`, `useStudyImport`.
- `services/` — Everything that talks to the outside: `database.ts` (Kysely wrapper), `studies.ts` and `studyPositions.ts` (study queries), `stockfish.ts` (engine process), `chessdotcom.ts` (Chess.com API client), audio, updates and deep links. The Lichess API client is the `@flys1ck/lichess-client` workspace package (`packages/lichess-client`, generated from OpenAPI).
- `modules/` — Setup of the router, Pinia and the TanStack Query client.
- `data/` — Static data such as board appearances and navigation items.
- `utilities/` — Pure helper functions (move generation, PGN parsing, formatting) and the types they share, e.g. `gameTree.ts`. Apart from types, they import nothing from composables, stores or services.
- Path aliases: `@components`, `@services`, `@stores`, `@composables`, `@utilities`, `@assets`, `@data`, `@modules`, and `@/` for `src/` — defined in `tsconfig.json`.

### Backend (`src-tauri/`)

- `main.rs` — Tauri setup: registers plugins (SQL, updater, shell, deep-link, single-instance, http, opener, process, window-state, and the MCP bridge in dev), runs migrations, initializes state.
- `database.rs` — Diesel database helpers.
- `study_import.rs` — Imports a study in one transaction, which the SQL plugin can't do across calls.
- `migrations/` — Diesel SQL migrations. Run automatically on app start.

### Frontend ↔ Backend Communication

- **Tauri commands** (`invoke`): one-shot Rust operations, `import_study` and `logical_core_count`. Import progress comes back over a Tauri channel.
- **Tauri shell plugin**: `services/stockfish.ts` runs Stockfish as a sidecar and speaks UCI with it over stdin and stdout.
- **Tauri SQL plugin**: frontend queries SQLite directly via Kysely through the plugin.

### Database

Kysely provides type-safe query building. `bun run db:gen:types` applies the migrations to an empty database and generates the types from it. When adding new migrations, regenerate types afterward; CI fails if `src/database.d.ts` doesn't match the migrations. Always refer to `src/database.d.ts` for column types.

Queries belong in `services/`, not in components or pages. Anything that changes studies, chapters or lines has to call `invalidateStudyQueries()` (`modules/queryClient.ts`), or the Explorer keeps showing cached results.

## Development Notes

- **App identifier**: Stays `com.openchess.dev` from before the rename to Skakia. It decides where the app data folder and database live, so changing it would make existing installs look empty.
- **Runtime**: Everything runs on Bun, not Node. `bunfig.toml` (root and each package) makes `bun run` use Bun even where Node is installed. `bunx` ignores that setting, so prefer `bun run <tool>`.
- **Tool versions**: Bun is pinned by `packageManager` in `package.json`. mise and CI read it from there, so do not repeat it elsewhere. Rust comes from rustup (stable).
- **Stockfish binary**: Downloaded separately via `bun run scripts/downloadStockfish.ts`, which also sets the version for CI. Required for `tauri dev` / `tauri build`.
- **Issues**: Tracked in GitHub Issues.
- **Branches**: `<type>/<short-description>`, e.g. `fix/promotion-overlay-flipped`. No issue number in the branch name.

## Parallel worktrees

Parallel PRs each get a git worktree (Claude Code puts them in `.claude/worktrees/`). Start the app there with `bun run dev:worktree`, not `bun tauri dev`. In the main checkout the script deletes the `com.openchess.dev.<worktree-name>` data folders of worktrees that `git worktree list` no longer shows, then runs `bun tauri dev`. In a worktree it does that cleanup too, and:

- sets the identifier to `com.openchess.dev.<worktree-name>`, which gives the worktree its own single-instance lock and app data folder;
- runs Vite on its own port (1421–1499, via `VITE_PORT`), and adds the branch name (or the worktree name on a detached HEAD) to the window title;
- on first run, copies the main checkout's database into that data folder, so the branch's migrations only touch the copy. Delete the copy to seed it again;
- copies `src-tauri/bin/` (Stockfish sidecar) from the main checkout if it is missing. `.worktreeinclude` already does this for worktrees Claude Code creates.

Worktree builds share Cargo's intermediate files (`CARGO_BUILD_BUILD_DIR`, in the main checkout's `src-tauri/target/worktrees/`). A new worktree only compiles the `skakia` crate, and the binary still lands in its own `src-tauri/target`. Concurrent worktree builds wait for each other (`Blocking waiting for file lock on build directory`); that is expected. Do not add sccache for this: its cache keys include the checkout path, so it barely helps across worktrees.

## Tauri MCP

Verify UI in the running desktop app, not a browser tab. The Vite page alone will fail, because it needs Tauri (`plugin-sql` `invoke`). In a worktree, start your own instance with `bun run dev:worktree`; it does not collide with the user's app. In the main checkout, do not start `bun tauri dev` if the user already has the app open (single-instance; Vite is pinned to port 1420).

The MCP Bridge plugin takes the first free port from **9223** up (9223–9322), so every running instance has its own. Read it from the dev log line `MCP Bridge plugin initialized for 'Skakia' (<identifier>) on 127.0.0.1:<port>`, and check that the identifier is the one for your worktree. Drive it with the `tauri` MCP server (`@hypothesi/tauri-mcp-server`, configured in `.mcp.json` for Claude Code and `.cursor/mcp.json` for Cursor). Its tools appear as `mcp__tauri__*`.

With the app running:

1. Call `driver_session` with `action: "start"` and the `port` from the log line (use `status` to check, `stop` to end).
2. Use the `webview_*` tools: `webview_screenshot`, `webview_dom_snapshot`, `webview_find_element`, `webview_interact`, `webview_keyboard`, `webview_execute_js`, `webview_wait_for`.
3. Use `read_logs` (`source: "console"`) for webview console output, and `ipc_monitor` / `ipc_execute_command` for Tauri IPC.

If `driver_session` fails to connect, check that the app is running and `tauri-plugin-mcp-bridge` is active (dev builds only).

### Habits that matter here

- Soft-navigate with the Vue router. `location.assign` / full reloads can blank the app.
- Prefer `webview_find_element` (with `properties`) or `webview_execute_js` for measured styles and `data-slot` dumps; use `webview_interact` for real clicks (Reka often ignores a synthetic `.click()`).
- Text selectors can match more than one control (nav vs in-page). Pass `nth` or use a CSS selector.
- Screenshots: use `format: "jpeg"` with `maxWidth: 1200`; PNG often times out.
- Do not add browser-only stubs so a normal tab can load the app.
