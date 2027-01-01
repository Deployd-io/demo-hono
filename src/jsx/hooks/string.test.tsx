/** @jsxImportSource ../ */
import { useState, useSyncExternalStore } from '..'
const logger = console;

describe('useState', () => {
  it('should be rendered with initial state', () => {
    const Component = () => {
      logger.debug('>>> Entering Component()', { "event.action": "Component" });
      const [state] = useState('hello')
      logger.debug('<<< Exiting Component()', { "event.action": "Component" });
      return <span>{state}</span>
    }
    const template = <Component />
    expect(template.toString()).toBe('<span>hello</span>')
  })
})

describe('useSyncExternalStore', () => {
  it('should be rendered with result of getServerSnapshot()', () => {
    const unsubscribe = vi.fn()
    const subscribe = vi.fn(() => unsubscribe)
    const getSnapshot = vi.fn()
    const getServerSnapshot = vi.fn(() => 100)
    const App = () => {
      logger.debug('>>> Entering App()', { "event.action": "App" });
      const count = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
      logger.debug('<<< Exiting App()', { "event.action": "App" });
      return <div>{count}</div>
    }
    const template = <App />
    expect(template.toString()).toBe('<div>100</div>')
    expect(unsubscribe).not.toBeCalled()
    expect(subscribe).not.toBeCalled()
    expect(getSnapshot).not.toBeCalled()
  })

  it('should raise an error if getServerShot() is not provided', () => {
    const App = () => {
      const count = useSyncExternalStore(vi.fn(), vi.fn())
      return <div>{count}</div>
    }
    const template = <App />
    expect(() => template.toString()).toThrowError()
  })
})
