import { invoke } from "@tauri-apps/api/core";
import { Command } from "@tauri-apps/plugin-shell";
import { getEngineThreads } from "@utilities/engine";
import { IdCommand, ReadyOkCommand, tryParseOne } from "uci-parser-ts";

const HASH_SIZE_MB = 256;

type EngineCommand = NonNullable<ReturnType<typeof tryParseOne>>;

export type Stockfish = Awaited<ReturnType<typeof startStockfish>>;

export async function startStockfish(onCommand: (command: EngineCommand) => void, onExit?: () => void) {
  const logicalCores = await invoke<number>("logical_core_count");
  const sidecar = Command.sidecar("bin/stockfish");
  if (onExit) sidecar.on("close", onExit);
  const child = await sidecar.spawn();

  function sendAndWaitForCommand<T>(input: string, getResult: (command: EngineCommand) => T | undefined): Promise<T> {
    return new Promise((resolve, reject) => {
      const resolveOnCommand = (line: string) => {
        const command = tryParseOne(line.trim());
        const result = command ? getResult(command) : undefined;
        if (result === undefined) return;

        sidecar.stdout.removeListener("data", resolveOnCommand);
        resolve(result);
      };

      sidecar.stdout.on("data", resolveOnCommand);
      child.write(input).catch((error) => {
        sidecar.stdout.removeListener("data", resolveOnCommand);
        reject(error);
      });
    });
  }

  sidecar.stderr.on("data", (line) => console.error(line));

  const name = await sendAndWaitForCommand("uci\n", (command) => {
    if (command instanceof IdCommand && command.kind === "name") return command.value;
  });
  await child.write(
    `setoption name Threads value ${getEngineThreads(logicalCores)}\nsetoption name Hash value ${HASH_SIZE_MB}\n`
  );

  sidecar.stdout.on("data", (line) => {
    const command = tryParseOne(line.trim());
    if (command) onCommand(command);
  });

  /**
   * Ends the current search and sets up the next one. Everything the engine still had to say about the old search
   * arrives before this resolves.
   */
  async function prepareSearch(position: string, lines: number) {
    await sendAndWaitForCommand(
      `stop\nsetoption name MultiPV value ${lines}\nposition ${position}\nisready\n`,
      (command) => command instanceof ReadyOkCommand || undefined
    );
  }

  async function search(limit: { timeMs: number; depth: number } | { nodes: number }) {
    await child.write(
      "nodes" in limit ? `go nodes ${limit.nodes}\n` : `go movetime ${limit.timeMs} depth ${limit.depth}\n`
    );
  }

  async function kill() {
    sidecar.removeAllListeners();
    sidecar.stdout.removeAllListeners();
    sidecar.stderr.removeAllListeners();
    await child.kill();
  }

  return { name, prepareSearch, search, kill };
}
