import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { test } from "vitest";

// for positions see https://www.chessprogramming.org/Perft_Results
const positions = {
  initial: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  "position 2": "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -",
  "position 3": "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -",
  "position 4": "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
  "position 5": "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
  kiwipete: "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
};

test("chessops movegen", async ({ bench }) => {
  await bench.compare(
    ...Object.entries(positions).map(([name, fen]) =>
      bench(name, () => {
        const setup = parseFen(fen).unwrap();
        const position = Chess.fromSetup(setup).unwrap();
        position.allDests();
      })
    )
  );
});
