/* oxlint-disable no-console */
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import * as tar from "tar";
import unzipper from "unzipper";

const STOCKFISH_VERSION = "19";

// SHA-256 digests GitHub lists for the release assets. Update them together with STOCKFISH_VERSION:
// gh api repos/official-stockfish/Stockfish/releases/tags/sf_<version> --jq '.assets[] | [.name, .digest]'
const STOCKFISH_ASSETS = {
  macos: {
    name: "stockfish-macos-universal",
    sha256: "a1f0e3bcc5a6927a11fe6fc8e54a779754645f3c2bae2cf13420fd1957adaa77",
  },
  linux: {
    name: "stockfish-linux-x86-64-universal",
    sha256: "9defc0d4e55d49c65a6d042f3e571a39fcea499ade6dbe741b53b8c65e03611f",
  },
  windows: {
    name: "stockfish-windows-x86-64-universal",
    sha256: "3c8bf1f9ea66a09350a40df4f632288285ac206d99f33ab5842c408fc30b48a7",
  },
};

function getStockfishAsset(targetTriple: string): { name: string; sha256: string } {
  if (targetTriple === "aarch64-apple-darwin" || targetTriple === "x86_64-apple-darwin") return STOCKFISH_ASSETS.macos;
  if (targetTriple === "x86_64-unknown-linux-gnu") return STOCKFISH_ASSETS.linux;
  if (targetTriple === "x86_64-pc-windows-msvc") return STOCKFISH_ASSETS.windows;
  throw new Error(`Unsupported target triple: ${targetTriple}`);
}

function getHostTargetTriple(): string {
  const platform = process.platform;
  if (platform === "darwin" && process.arch === "arm64") return "aarch64-apple-darwin";
  if (platform === "darwin" && process.arch === "x64") return "x86_64-apple-darwin";
  if (platform === "linux" && process.arch === "x64") return "x86_64-unknown-linux-gnu";
  if (platform === "win32" && process.arch === "x64") return "x86_64-pc-windows-msvc";
  throw new Error(`Unsupported host: ${platform}-${process.arch}`);
}

const TARGET_TRIPLE = process.env.TARGET_TRIPLE ?? getHostTargetTriple();
const IS_WINDOWS_TARGET = TARGET_TRIPLE.endsWith("-windows-msvc");
const ARCHIVE_EXTENSION = IS_WINDOWS_TARGET ? ".zip" : ".tar.gz";
const BINARY_EXTENSION = IS_WINDOWS_TARGET ? ".exe" : "";
const ASSET = getStockfishAsset(TARGET_TRIPLE);
const DOWNLOAD_URL = `https://github.com/official-stockfish/Stockfish/releases/download/sf_${STOCKFISH_VERSION}/${ASSET.name}${ARCHIVE_EXTENSION}`;
const OUTPUT_DIRECTORY = "external";
const BINARY_PATH = join(OUTPUT_DIRECTORY, `stockfish${BINARY_EXTENSION}`);

const isStockfishBinary = (path: string): boolean => path.endsWith(`${ASSET.name}${BINARY_EXTENSION}`);

async function downloadArchive(): Promise<Uint8Array> {
  console.log(`Downloading ${DOWNLOAD_URL}`);
  const response = await fetch(DOWNLOAD_URL);
  if (!response.ok) throw new Error(`Download failed: ${response.status} ${response.statusText}`);
  const archive = new Uint8Array(await response.arrayBuffer());

  const sha256 = new Bun.CryptoHasher("sha256").update(archive).digest("hex");
  if (sha256 !== ASSET.sha256) throw new Error(`Checksum mismatch: expected ${ASSET.sha256}, got ${sha256}`);
  return archive;
}

async function extractBinary(archive: Uint8Array, workDirectory: string): Promise<void> {
  if (IS_WINDOWS_TARGET) {
    const zip = await unzipper.Open.buffer(Buffer.from(archive));
    const binary = zip.files.find((file) => isStockfishBinary(file.path));
    if (!binary) throw new Error(`No ${ASSET.name}${BINARY_EXTENSION} in the archive`);
    await Bun.write(BINARY_PATH, await binary.buffer());
    return;
  }

  const archivePath = join(workDirectory, `stockfish${ARCHIVE_EXTENSION}`);
  await Bun.write(archivePath, archive);
  let binaryPath: string | undefined;
  await tar.extract({
    file: archivePath,
    cwd: workDirectory,
    filter: (path) => {
      if (!isStockfishBinary(path)) return false;
      binaryPath = path;
      return true;
    },
  });
  if (!binaryPath) throw new Error(`No ${ASSET.name} in the archive`);
  // Copying keeps the executable bit the archive sets.
  copyFileSync(join(workDirectory, binaryPath), BINARY_PATH);
}

async function main(): Promise<void> {
  const archive = await downloadArchive();
  mkdirSync(OUTPUT_DIRECTORY, { recursive: true });
  const workDirectory = mkdtempSync(join(tmpdir(), "stockfish-"));
  try {
    await extractBinary(archive, workDirectory);
  } finally {
    rmSync(workDirectory, { recursive: true, force: true });
  }
  console.log(`Stockfish ${STOCKFISH_VERSION} saved to ${BINARY_PATH}`);
}

if (import.meta.main) {
  main().catch((error: Error) => {
    console.error(error.message);
    process.exit(1);
  });
}
