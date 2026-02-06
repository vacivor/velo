import type { Context } from "../context.ts"

export type Middleware =
  (ctx: Context, next: () => Promise<void>) => Promise<void> | void

export function compose(middlewares: Middleware[]) {
  return function (ctx: Context) {
    let index = -1

    function dispatch(i: number): Promise<void> {
      if (i <= index) {
        return Promise.reject(new Error("next() called multiple times"))
      }
      index = i
      const fn = middlewares[i]
      if (!fn) return Promise.resolve()
      return Promise.resolve(fn(ctx, () => dispatch(i + 1)))
    }

    return dispatch(0)
  }
}
