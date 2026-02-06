# Velo

A tiny Deno web framework

## Quick Start
```ts
import { Velo } from "./velo.ts";
import { Router } from "./router/router.ts";

const app = new Velo();
const router = new Router();

app.use(async (ctx, next) => {
  console.log(ctx.req.method, ctx.req.url);
  await next();
});

router.get("/users/{id}", (ctx) => {
  ctx.json({ userId: ctx.params.id });
});

router.get("/files/{*path}", (ctx) => {
  ctx.text(`file = ${ctx.params.path}`);
});

router.get("/posts/{id:\\d+}", (ctx) => {
  ctx.text(`post ${ctx.params.id}`);
});

app.use(router.routes());
app.listen(3000);
```

Run:
```sh
deno task dev
```

Or:
```sh
deno run --allow-net --watch main.ts
```

## Routing Rules
- Param segment: `/users/{id}` -> `ctx.params.id`
- Param segment with a pattern: `/posts/{id:\d+}`
- Wildcard segment: `/files/{*path}` -> `ctx.params.path`
- Match priority: static > param > wildcard
- Wildcard only works at the end of the path

## Methods
```ts
router.get("/a", (ctx) => ctx.text("ok"));
router.post("/a", (ctx) => ctx.text("ok"));
router.put("/a", (ctx) => ctx.text("ok"));
router.patch("/a", (ctx) => ctx.text("ok"));
router.delete("/a", (ctx) => ctx.text("ok"));
router.head("/a", (ctx) => ctx.text("ok"));
router.options("/a", (ctx) => ctx.text("ok"));
router.trace("/a", (ctx) => ctx.text("ok"));
router.connect("/a", (ctx) => ctx.text("ok"));
router.all("/a", (ctx) => ctx.text("ok"));
```

## Middleware
- Signature: `(ctx, next) => Promise<void> | void`
- `next()` can only be called once (calling twice throws)

## Route Handler
- Signature: `(ctx) => Promise<void> | void`
- Multiple handlers can be chained via `ctx.Next()` (Iris-style)
```ts
router.get("/chain", [
  async (ctx) => {
    ctx.state.set("start", true);
    await ctx.Next();
  },
  (ctx) => {
    ctx.text("ok");
  },
]);
```

## Context
- `ctx.req`: raw `Request`
- `ctx.res`: `Response | null`
- `ctx.params`: route params
- `ctx.query`: parsed query params (same key -> array)
- `await ctx.body<T>()`: parse request body into object/text
- `ctx.json(data, status?)`
- `ctx.text(data, status?)`
