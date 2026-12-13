export * from "./src/index";
export * from "./src/client.gen";

import { createClient, createConfig } from "./src/client/index";

export const explorerClient = createClient(createConfig({ baseUrl: "https://explorer.lichess.org" }));
// Never set auth here: the tablebase rejects the CORS preflight that an Authorization header triggers
export const tablebaseClient = createClient(createConfig({ baseUrl: "https://tablebase.lichess.org" }));
