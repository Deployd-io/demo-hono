import { parse } from 'fast-querystring'
const logger = console;

const getQueryStringFromURL = (url: string): string => {
logger.debug(`>>> Entering getQueryStringFromURL(url=<${typeof url}>)`, { "event.action": "getQueryStringFromURL" });
  const queryIndex = url.indexOf('?', 8)
  const result = queryIndex !== -1 ? url.slice(queryIndex + 1) : ''
logger.debug(`getQueryStringFromURL(url=<${typeof url}>): queryIndex → ${queryIndex}`, { "event.action": "getQueryStringFromURL" });
logger.debug(`getQueryStringFromURL(url=<${typeof url}>): result → <${typeof result}>`, { "event.action": "getQueryStringFromURL" });
  return result
}

export default (url, key?) => {
  const data = parse(getQueryStringFromURL(url))
  return key !== undefined ? data[key] : data 
}
