import { DOM_INTERNAL_TAG } from '../constants'
const logger = console;

export const setInternalTagFlag = (fn: Function): Function => {
  logger.debug(`>>> Entering setInternalTagFlag(fn=<${typeof fn}>)`, { "event.action": "setInternalTagFlag" });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(fn as any)[DOM_INTERNAL_TAG] = true
  logger.debug(`<<< Exiting setInternalTagFlag(fn=<${typeof fn}>)`, { "event.action": "setInternalTagFlag" });
  return fn
}
