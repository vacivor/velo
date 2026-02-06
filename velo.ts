import { Middleware } from "./middleware/compose.ts";
import { createServer } from "./http/server.ts";

export class Velo {
  middlewares: Middleware[] = [];

  use(mw: Middleware) {
    this.middlewares.push(mw);
  }

  listen(port: number) {
    const handler = createServer(this.middlewares);
    console.log(`🚀 listening on http://localhost:${port}`);
    Deno.serve({ port }, handler);
  }
}
