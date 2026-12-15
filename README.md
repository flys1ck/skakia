# Skakia

A cross-platform desktop chess application built with Tauri and Vue 3.

- **Frontend**: Vue 3 + TypeScript + Vite + TailwindCSS
- **Backend**: Rust (Tauri 2)
- **Database**: SQLite via Tauri SQL plugin, with Kysely for type-safe queries and Diesel for migrations
- **Package manager**: Bun

## Prerequisites

- [Rust](https://rustup.rs/)
- [Bun](https://bun.sh/). With [mise](https://mise.jdx.dev/), `mise trust && mise install` in the repository installs the right version. Node.js is not needed.
- Linux only:

```bash
sudo apt-get install -y libwebkit2gtk-4.1-dev libayatana-appindicator3-dev webkit2gtk-driver xvfb
```

## Local Development

**1. Install dependencies**

```bash
bun install
```

**2. Download Stockfish and generate Tauri binary sidecar**

The Stockfish binary is not committed to the repository. Download it for your platform:

```bash
bun run scripts/downloadStockfish.ts
```

This places the binary at `external/stockfish` (`stockfish.exe` on Windows) after checking it against the SHA-256 pinned in the script. It only needs to be run once (or when the Stockfish version changes). Tauri requires the binary to be named with a target triple suffix. Run:

```bash
bun run scripts/generateTargetTriple.ts
```

**3. Start the app**

```bash
bun tauri dev
```

## Parallel worktrees

To work on several branches at once, give each one a git worktree and start the app there with:

```bash
bun run dev:worktree
```

Each worktree gets its own app identifier, Vite port and database (seeded from your main database on first run), so its instance runs next to the app in your main checkout. The script also copies the Stockfish sidecar from the main checkout, and deletes the app data folders of worktrees that no longer exist. In the main checkout it is the same as `bun tauri dev`. Worktrees share Cargo's intermediate build files in `src-tauri/target/worktrees/` of the main checkout, so after the first worktree build a new worktree only compiles the `skakia` crate. Two worktrees compiling at the same moment take turns. `cargo clean` in the main checkout removes the shared files too.

## Updating Stockfish

Find new Stockfish releases on the [official Stockfish releases page](https://github.com/official-stockfish/Stockfish/releases). Set `STOCKFISH_VERSION` in `scripts/downloadStockfish.ts` to the release number (CI uses it too) and update the SHA-256 digests next to it (the comment there has the command), then run:

```bash
bun run scripts/downloadStockfish.ts
bun run scripts/generateTargetTriple.ts
```

The first script downloads the platform-appropriate Stockfish archive and extracts the binary to `external/`. The second regenerates the Tauri sidecar in `src-tauri/bin/`. Restart `bun tauri dev` after updating the binary. If the app still uses the previous binary, remove the debug build before restarting:

```bash
rm -rf src-tauri/target/debug
```

## Code Quality

```bash
bun run fmt           # Format (oxfmt)
bun run lint          # Lint with auto-fix (oxlint)
bun run types:check   # TypeScript type checking
bun run test:unit     # Unit tests (Vitest)
```

## Building a Release Locally

```bash
bun tauri build
```

The bundled app (`.app`, `.dmg`, `.deb`, `.exe`, etc.) is output to `src-tauri/target/release/bundle/`.

The app version is read from `package.json`. To cut a new version, update the `version` field there — `tauri.conf.json` reads it via `"version": "../package.json"`.

## Release workflow

Triggered manually via GitHub workflow. Builds the app in parallel across the targets:

| Runner           | Arch           | Output               |
| ---------------- | -------------- | -------------------- |
| `macos-latest`   | ARM64 (M1+)    | `.dmg` / `.app`      |
| `macos-latest`   | x86_64 (Intel) | `.dmg` / `.app`      |
| `ubuntu-22.04`   | x86_64         | `.deb` / `.AppImage` |
| `windows-latest` | x86_64         | `.exe` / `.msi`      |

Creates a **draft** GitHub release named `Skakia v<version>` with auto-generated release notes and attaches all platform artifacts. Publish the draft manually once you've reviewed it. The release also produces a `latest.json` updater manifest consumed by the in-app auto-updater endpoint configured in `tauri.conf.json`.

### Required environment variables

| Secret                               | Purpose                      |
| ------------------------------------ | ---------------------------- |
| `TAURI_SIGNING_PRIVATE_KEY`          | Signs update artifacts       |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Password for the signing key |

## IDE Setup

VS Code with the following extensions:

- [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) — Vue 3 language support
- [Oxc](https://marketplace.visualstudio.com/items?itemName=oxc.oxc-vscode) — formatting and linting on save (oxfmt, oxlint)
- [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) — Tauri tooling
- [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer) — Rust language support

## License

Skakia is free software, licensed under the [GNU General Public License v3.0 or later](LICENSE).

The chess piece sets in [`src/assets/pieces`](src/assets/pieces) keep their own licenses, listed in each folder. The [Maestro](src/assets/pieces/maestro) set is an exception to the GPL: it is licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), which does not allow commercial use. Remove it before distributing Skakia commercially.

Release builds bundle the [Stockfish](https://stockfishchess.org/) engine as a separate executable. Stockfish is licensed under the GPL v3; its source code is at [official-stockfish/Stockfish](https://github.com/official-stockfish/Stockfish).

### Name and logo

The GPL covers the code, not the Skakia name and logo. If you distribute a modified version, give it its own name and logo and state clearly that it is unofficial. See [TRADEMARK.md](TRADEMARK.md) for details.
