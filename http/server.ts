import { compose, type Middleware } from "../middleware/compose.ts";
import { Context } from "../context.ts";

export function createServer(middlewares: Middleware[]) {
  const handler = compose(middlewares);

  return async (req: Request): Promise<Response> => {
    const ctx = new Context(req);
    await handler(ctx);
    return ctx.res ?? new Response("Not Found", { status: 404 });
  };
}
