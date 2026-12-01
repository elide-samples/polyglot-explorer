// Entry point: elide --interop serve src/server.ts (or run). PORT and HOST choose the address.
//
// The server is started with Elide.serve rather than a default export so it can report the address it bound;
// `elide serve --port` does not apply to it, and the serve dashboard still tracks its requests.

const BANNER = String.raw`
                   _                 _
  __ _ _   _  __ _| | _____  ___ ___| |
 / _${"`"} | | | |/ _${"`"} | |/ / _ \/ __/ _ \ |
| (_| | |_| | (_| |   <  __/ (_|  __/ |
 \__, |\__,_|\__,_|_|\_\___|\___\___|_|
    |_|
`;

console.log(BANNER);

// Imported after the banner so it prints before the catalog loads.
const { handle } = await import("./app.ts");

const server = Elide.serve({
  hostname: process.env.HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 8080),
  fetch: handle,
});

console.log(`Serving at ${server.hostname}:${server.port}`);
