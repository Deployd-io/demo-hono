const logger = console;
/**
 * @module
 * Stream utility.
 */

export class StreamingApi {
  private writer: WritableStreamDefaultWriter<Uint8Array>
  private encoder: TextEncoder
  private writable: WritableStream
  private abortSubscribers: (() => void | Promise<void>)[] = []
  responseReadable: ReadableStream
  /**
   * Whether the stream has been aborted.
   */
  aborted: boolean = false
  /**
   * Whether the stream has been closed normally.
   */
  closed: boolean = false

  constructor(writable: WritableStream, _readable: ReadableStream) {
    logger.debug(`>>> Entering constructor(writable=<${typeof writable}>,_readable=<${typeof _readable}>)`, { "event.action": "constructor" });
    this.writable = writable
    this.writer = writable.getWriter()
    this.encoder = new TextEncoder()

    logger.debug(`constructor(writable=<${typeof writable}>,_readable=<${typeof _readable}>): this.writable → <${typeof this.writable}>`, { "event.action": "constructor" });
    const reader = _readable.getReader()

    logger.debug(`constructor(writable=<${typeof writable}>,_readable=<${typeof _readable}>): reader → <${typeof reader}>`, { "event.action": "constructor" });
    // in case the user disconnects, let the reader know to cancel
    // this in-turn results in responseReadable being closed
    // and writeSSE method no longer blocks indefinitely
    this.abortSubscribers.push(async () => {
      await reader.cancel()
    })

    this.responseReadable = new ReadableStream({
      async pull(controller) {
        logger.debug(`>>> Entering pull(controller=<${typeof controller}>)`, { "event.action": "pull" });
        const { done, value } = await reader.read()
        done ? controller.close() : controller.enqueue(value)
        logger.debug(`<<< Exiting pull(controller=<${typeof controller}>)`, { "event.action": "pull" });
      },
      cancel: () => {
        if (!this.closed) {
          this.abort()
        }
        logger.debug(`<<< Exiting constructor(writable=<${typeof writable}>,_readable=<${typeof _readable}>)`, { "event.action": "constructor" });
      },
    })
  }

  async write(input: Uint8Array | string): Promise<StreamingApi> {
    logger.debug(`>>> Entering write(input=<${typeof input}>)`, { "event.action": "write" });
    try {
      if (typeof input === 'string') {
        input = this.encoder.encode(input)
      }
      await this.writer.write(input)
    } catch {
      logger.error(`Exception in write(input=<${typeof input}>): (no error binding)`, { "event.action": "write", "event.category": "process" });
      // Do nothing. If you want to handle errors, create a stream by yourself.
    }
    logger.debug(`<<< Exiting write(input=<${typeof input}>)`, { "event.action": "write" });
    return this
  }

  async writeln(input: string): Promise<StreamingApi> {
    logger.debug(`>>> Entering writeln(input=<${typeof input}>)`, { "event.action": "writeln" });
    await this.write(input + '\n')
    logger.debug(`<<< Exiting writeln(input=<${typeof input}>)`, { "event.action": "writeln" });
    return this
  }

  sleep(ms: number): Promise<unknown> {
    logger.debug(`>>> Entering sleep(ms=${ms})`, { "event.action": "sleep", "logrite.ms": ms });
    logger.debug(`<<< Exiting sleep(ms=${ms})`, { "event.action": "sleep", "logrite.ms": ms });
    return new Promise((res) => setTimeout(res, ms))
  }

  async close() {
    logger.debug('>>> Entering close()', { "event.action": "close" });
    this.closed = true
    try {
      logger.debug(`close(): this.closed → ${Object(this.closed) === this.closed ? typeof this.closed : String(this.closed)}`, { "event.action": "close" });
      await this.writer.close()
    } catch {
      logger.error('Exception in close()', { "event.action": "close", "event.category": "process" });
      // Do nothing. If you want to handle errors, create a stream by yourself.
      logger.debug('<<< Exiting close()', { "event.action": "close" });
    }
  }

  async pipe(body: ReadableStream) {
    logger.debug(`>>> Entering pipe(body=<${typeof body}>)`, { "event.action": "pipe" });
    this.writer.releaseLock()
    try {
      await body.pipeTo(this.writable, { preventClose: true, preventAbort: true })
    } finally {
      this.writer = this.writable.getWriter()
    }
    logger.debug(`<<< Exiting pipe(body=<${typeof body}>)`, { "event.action": "pipe" });
  }

  onAbort(listener: () => void | Promise<void>) {
    this.abortSubscribers.push(listener)
  }

  /**
   * Abort the stream.
   * You can call this method when stream is aborted by external event.
   */
  abort() {
    logger.debug('>>> Entering abort()', { "event.action": "abort" });
    if (!this.aborted) {
      this.aborted = true
      logger.debug(`abort(): this.aborted → ${Object(this.aborted) === this.aborted ? typeof this.aborted : String(this.aborted)}`, { "event.action": "abort" });
      this.abortSubscribers.forEach((subscriber) => subscriber())
    }
    logger.debug('<<< Exiting abort()', { "event.action": "abort" });
  }
}
