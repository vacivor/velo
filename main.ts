import { Velo } from "./velo.ts";
import { Router } from "./router/router.ts";

let velo = new Velo();
let router = new Router();

velo.use(async (ctx, next) => {
  console.log(ctx.req.method, ctx.req.url);
  await next();
});

router.get("/users/{id}", (ctx) => {
  ctx.json({ userId: ctx.params.id });
});

router.get("/files/{*path}", (ctx) => {
  ctx.text(`file = ${ctx.params.path}`);
});

velo.use(router.routes());

velo.listen(3000);
