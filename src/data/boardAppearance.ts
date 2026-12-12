export const BOARD_COLORS = [
  { value: "walnut", label: "Walnut" },
  { value: "green", label: "Green" },
  { value: "blue", label: "Blue" },
  { value: "sand", label: "Sand" },
  { value: "mauve", label: "Mauve" },
  { value: "gray", label: "Gray" },
] as const;

export const PIECE_SETS = [
  {
    value: "maestro",
    label: "Maestro",
    author: "sadsnake1",
    source: "https://github.com/lichess-org/lila/tree/master/public/piece/maestro",
    license: "CC BY-NC-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
  },
  {
    value: "cburnett",
    label: "Cburnett",
    author: "Colin M.L. Burnett",
    source: "https://en.wikipedia.org/wiki/User:Cburnett",
    license: "GPLv2+",
    licenseUrl: "https://www.gnu.org/licenses/old-licenses/gpl-2.0.html",
  },
  {
    value: "merida",
    label: "Merida",
    author: "Armando Hernandez Marroquin",
    source: "https://github.com/lichess-org/lila/tree/master/public/piece/merida",
    license: "GPLv2+",
    licenseUrl: "https://www.gnu.org/licenses/old-licenses/gpl-2.0.html",
  },
  {
    value: "kosal",
    label: "Kosal",
    author: "Philatype",
    source: "https://github.com/philatype/kosal",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  },
  {
    value: "chessnut",
    label: "Chessnut",
    author: "Alexis Luengas",
    source: "https://github.com/LexLuengas/chessnut-pieces",
    license: "Apache 2.0",
    licenseUrl: "https://www.apache.org/licenses/LICENSE-2.0",
  },
  {
    value: "fantasy",
    label: "Fantasy",
    author: "Maurizio Monge",
    source: "https://github.com/maurimo/chess-art",
    license: "MIT",
    licenseUrl: "https://github.com/maurimo/chess-art/blob/main/LICENSE",
  },
] as const;

export type BoardColor = (typeof BOARD_COLORS)[number]["value"];
export type PieceSet = (typeof PIECE_SETS)[number]["value"];
