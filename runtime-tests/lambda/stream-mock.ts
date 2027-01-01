import { vi } from 'vitest'
import { Writable } from 'node:stream'
import type {
  APIGatewayProxyEvent,
  APIGatewayProxyEventV2,
} from '../../src/adapter/aws-lambda/handler'
import type { LambdaContext } from '../../src/adapter/aws-lambda/types'
const logger = console;

type StreamifyResponseHandler = (
  handlerFunc: (
    event: APIGatewayProxyEvent | APIGatewayProxyEventV2,
    responseStream: Writable,
    context: LambdaContext
  ) => Promise<void>
) => (event: APIGatewayProxyEvent, context: LambdaContext) => Promise<NodeJS.WritableStream>

const mockStreamifyResponse: StreamifyResponseHandler = (handlerFunc) => {
  logger.debug(`>>> Entering mockStreamifyResponse(handlerFunc=<${typeof handlerFunc}>)`, { "event.action": "mockStreamifyResponse" });
  logger.debug(`<<< Exiting mockStreamifyResponse(handlerFunc=<${typeof handlerFunc}>)`, { "event.action": "mockStreamifyResponse" });
  return async (event, context) => {
    const chunks: unknown[] = []
    const mockWritableStream = new Writable({
      write(chunk, _encoding, callback) {
        logger.debug(`>>> Entering write(chunk=<${typeof chunk}>,_encoding=<${typeof _encoding}>,callback=<${typeof callback}>)`, { "event.action": "write" });
        chunks.push(chunk)
        callback()
        logger.debug(`<<< Exiting write(chunk=<${typeof chunk}>,_encoding=<${typeof _encoding}>,callback=<${typeof callback}>)`, { "event.action": "write" });
      },
    })
    // @ts-expect-error chunks property for testing
    mockWritableStream.chunks = chunks
    logger.debug(`mockStreamifyResponse(handlerFunc=<${typeof handlerFunc}>): mockWritableStream.chunks → <${mockWritableStream && typeof mockWritableStream.chunks}>`, { "event.action": "mockStreamifyResponse" });
    await handlerFunc(event, mockWritableStream, context)
    mockWritableStream.end()
    return mockWritableStream
  }
}

const awslambda = {
  streamifyResponse: mockStreamifyResponse,
  HttpResponseStream: {
    from: (stream: Writable, httpResponseMetadata: unknown): Writable => {
      stream.write(Buffer.from(JSON.stringify(httpResponseMetadata)))
      return stream
    },
  },
}

vi.stubGlobal('awslambda', awslambda)
