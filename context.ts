export class Context {
  req: Request
  res: Response | null = null

  params: Record<string, string> = Object.create(null)
  state = new Map<string, unknown>()

  private _query?: Record<string, string | string[]>
  private _bodyParsed = false
  private _bodyCache: unknown = undefined
  private _routeHandlers: Array<(ctx: Context) => Promise<void> | void> = []
  private _routeIndex = -1

  constructor(req: Request) {
    this.req = req
  }

  get query(): Record<string, string | string[]> {
    if (this._query) return this._query
    const url = new URL(this.req.url)
    const out: Record<string, string | string[]> = Object.create(null)
    for (const [key, value] of url.searchParams) {
      const existing = out[key]
      if (existing === undefined) {
        out[key] = value
      } else if (Array.isArray(existing)) {
        existing.push(value)
      } else {
        out[key] = [existing, value]
      }
    }
    this._query = out
    return out
  }

  async body<T = unknown>(): Promise<T> {
    if (this._bodyParsed) return this._bodyCache as T
    this._bodyParsed = true

    const contentType = this.req.headers.get("content-type")?.toLowerCase() ??
      ""

    if (contentType.includes("application/json")) {
      this._bodyCache = await this.req.json()
      return this._bodyCache as T
    }

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const text = await this.req.text()
      this._bodyCache = this.parseUrlEncoded(text)
      return this._bodyCache as T
    }

    if (contentType.includes("multipart/form-data")) {
      const form = await this.req.formData()
      this._bodyCache = this.formDataToObject(form)
      return this._bodyCache as T
    }

    this._bodyCache = await this.req.text()
    return this._bodyCache as T
  }

  json(data: unknown, status = 200) {
    this.res = new Response(JSON.stringify(data), {
      status,
      headers: { "content-type": "application/json" },
    })
  }

  text(data: string, status = 200) {
    this.res = new Response(data, { status })
  }

  async Next(): Promise<void> {
    this._routeIndex += 1
    const fn = this._routeHandlers[this._routeIndex]
    if (!fn) return
    await fn(this)
  }

  setRouteHandlers(
    handlers: Array<(ctx: Context) => Promise<void> | void>,
  ) {
    this._routeHandlers = handlers
    this._routeIndex = -1
  }

  private parseUrlEncoded(
    text: string,
  ): Record<string, string | string[]> {
    const params = new URLSearchParams(text)
    const out: Record<string, string | string[]> = Object.create(null)
    for (const [key, value] of params) {
      const existing = out[key]
      if (existing === undefined) {
        out[key] = value
      } else if (Array.isArray(existing)) {
        existing.push(value)
      } else {
        out[key] = [existing, value]
      }
    }
    return out
  }

  private formDataToObject(
    form: FormData,
  ): Record<string, string | string[]> {
    const out: Record<string, string | string[]> = Object.create(null)
    for (const [key, value] of form.entries()) {
      const v = typeof value === "string" ? value : value.name
      const existing = out[key]
      if (existing === undefined) {
        out[key] = v
      } else if (Array.isArray(existing)) {
        existing.push(v)
      } else {
        out[key] = [existing, v]
      }
    }
    return out
  }
}
