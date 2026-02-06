import type { Middleware } from "../middleware/compose.ts"
import type { Context } from "../context.ts"
import { RouteNode } from "./node.ts"

export type Handler = (ctx: Context) => Promise<void> | void

export class Router {
  private root = new RouteNode()

  all(path: string, handler: Handler | Handler[]) {
    this.add("*", path, handler)
  }

  get(path: string, handler: Handler | Handler[]) {
    this.add("GET", path, handler)
  }

  post(path: string, handler: Handler | Handler[]) {
    this.add("POST", path, handler)
  }

  put(path: string, handler: Handler | Handler[]) {
    this.add("PUT", path, handler)
  }

  patch(path: string, handler: Handler | Handler[]) {
    this.add("PATCH", path, handler)
  }

  delete(path: string, handler: Handler | Handler[]) {
    this.add("DELETE", path, handler)
  }

  head(path: string, handler: Handler | Handler[]) {
    this.add("HEAD", path, handler)
  }

  options(path: string, handler: Handler | Handler[]) {
    this.add("OPTIONS", path, handler)
  }

  trace(path: string, handler: Handler | Handler[]) {
    this.add("TRACE", path, handler)
  }

  connect(path: string, handler: Handler | Handler[]) {
    this.add("CONNECT", path, handler)
  }

  add(method: string, path: string, handler: Handler | Handler[]) {
    const segments = this.normalize(path)
    let node = this.root

    for (const seg of segments) {
      // wildcard: {*path}
      if (seg.startsWith("{*") && seg.endsWith("}")) {
        const name = seg.slice(2, -1)
        node.wildcardChild ??= new RouteNode()
        node.wildcardName = name
        node = node.wildcardChild
        break
      }

      // param: {id} or {id:\\d+}
      if (seg.startsWith("{") && seg.endsWith("}")) {
        const inner = seg.slice(1, -1)
        const [name, pattern] = this.splitParam(inner)
        node.paramChild ??= new RouteNode()
        node.paramName = name
        if (pattern) {
          const compiled = new RegExp(`^${pattern}$`)
          if (
            node.paramPatternSource &&
            node.paramPatternSource !== pattern
          ) {
            throw new Error(`Conflicting param pattern: {${inner}}`)
          }
          node.paramPattern = compiled
          node.paramPatternSource = pattern
        }
        node = node.paramChild
        continue
      }

      // static
      if (!node.staticChildren.has(seg)) {
        node.staticChildren.set(seg, new RouteNode())
      }
      node = node.staticChildren.get(seg)!
    }

    if (node.handlers.has(method)) {
      throw new Error(`Duplicate route: ${method} ${path}`)
    }

    const wrapped = this.wrapHandler(
      Array.isArray(handler) ? handler : [handler],
    )
    node.handlers.set(method, wrapped)
  }

  routes(): Middleware {
    return async (ctx, next) => {
      const url = new URL(ctx.req.url)
      const matched = this.matchPath(url.pathname)

      if (!matched) return next()

      const method = ctx.req.method
      let handler = matched.node.handlers.get(method) ??
        matched.node.handlers.get("*")
      let headFromGet = false
      if (!handler && method === "HEAD") {
        const getHandler = matched.node.handlers.get("GET")
        if (getHandler) {
          handler = getHandler
          headFromGet = true
        }
      }

      if (handler) {
        ctx.params = matched.params
        await handler(ctx, next)
        if (headFromGet && ctx.res?.body) {
          try {
            await ctx.res.body.cancel()
          } catch {
            // ignore
          }
          ctx.res = new Response(null, {
            status: ctx.res.status,
            headers: ctx.res.headers,
          })
        }
        return
      }

      const allowedSet = new Set(matched.node.handlers.keys())
      allowedSet.delete("*")
      if (allowedSet.has("GET") && !allowedSet.has("HEAD")) {
        allowedSet.add("HEAD")
      }
      allowedSet.add("OPTIONS")
      const allowed = Array.from(allowedSet).sort()
      if (allowed.length === 0) return next()

      const allowHeader = allowed.join(", ")
      if (method === "OPTIONS") {
        ctx.res = new Response(null, {
          status: 204,
          headers: { Allow: allowHeader },
        })
        return
      }

      ctx.res = new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: allowHeader },
      })
    }
  }

  private matchPath(
    pathname: string,
  ): { node: RouteNode; params: Record<string, string> } | null {
    const segments = this.normalize(pathname)
    const params: Record<string, string> = Object.create(null)
    let node = this.root

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]

      // static > param > wildcard
      const staticNode = node.staticChildren.get(seg)
      if (staticNode) {
        node = staticNode
        continue
      }

      if (node.paramChild) {
        if (!node.paramPattern || node.paramPattern.test(seg)) {
          params[node.paramName!] = this.safeDecode(seg)
          node = node.paramChild
          continue
        }
      }

      if (node.wildcardChild) {
        const rest = segments.slice(i).map((s) => this.safeDecode(s)).join("/")
        params[node.wildcardName!] = rest
        node = node.wildcardChild
        break
      }

      return null
    }

    return { node, params }
  }

  private normalize(path: string): string[] {
    return path.split("/").filter(Boolean)
  }

  private splitParam(value: string): [string, string | null] {
    const idx = value.indexOf(":")
    if (idx === -1) return [value, null]
    const name = value.slice(0, idx)
    const pattern = value.slice(idx + 1)
    return [name, pattern || null]
  }

  private safeDecode(value: string): string {
    try {
      return decodeURIComponent(value)
    } catch {
      return value
    }
  }

  private wrapHandler(handlers: Handler[]): Middleware {
    if (handlers.length === 1) {
      const single = handlers[0]
      return async (ctx) => {
        await single(ctx)
      }
    }
    return async (ctx) => {
      ctx.setRouteHandlers(handlers)
      await ctx.Next()
    }
  }
}
