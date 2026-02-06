import type { Middleware } from "../middleware/compose.ts"

export class RouteNode {
  staticChildren = new Map<string, RouteNode>()

  paramChild?: RouteNode
  paramName?: string
  paramPattern?: RegExp
  paramPatternSource?: string

  wildcardChild?: RouteNode
  wildcardName?: string

  handlers = new Map<string, Middleware>()
}
