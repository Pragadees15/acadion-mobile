// URL and URLSearchParams for React Native
// Adds global.URL and global.URLSearchParams
import 'react-native-url-polyfill/auto';

// Buffer shim for libs expecting Node.js Buffer
import {Buffer as NodeBuffer} from 'buffer';

const g: any = global as unknown as Record<string, unknown>;
if (typeof g.Buffer === 'undefined') {
  g.Buffer = NodeBuffer;
}

// Minimal no-op shims for common web-only globals that some libs probe for
// They are intentionally lightweight and only defined if absent.
if (typeof g.self === 'undefined') {
  g.self = g;
}
if (typeof g.navigator === 'undefined') {
  g.navigator = {};
}
if (typeof g.location === 'undefined') {
  g.location = {href: ''};
}
if (typeof g.__REACT_DEVTOOLS_GLOBAL_HOOK__ === 'undefined') {
  g.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {};
}

// Timers / performance shims used by schedulers and animations
if (typeof g.setImmediate === 'undefined') {
  g.setImmediate = (fn: (...args: unknown[]) => void, ...args: unknown[]) =>
    setTimeout(fn, 0, ...args);
}
if (typeof g.requestAnimationFrame === 'undefined') {
  g.requestAnimationFrame = (cb: (ts: number) => void) =>
    setTimeout(() => cb(Date.now()), 16) as unknown as number;
}
if (typeof g.cancelAnimationFrame === 'undefined') {
  g.cancelAnimationFrame = (id: number) => clearTimeout(id as unknown as NodeJS.Timeout);
}
if (typeof g.performance === 'undefined') {
  g.performance = { now: () => Date.now() };
}

// Very light structuredClone fallback (non-spec compliant for complex types)
// Be defensive: return primitives/undefined as-is to avoid JSON.parse errors
if (typeof g.structuredClone === 'undefined') {
  g.structuredClone = (value: unknown) => {
    if (value === undefined || value === null) return value as undefined | null;
    const type = typeof value;
    if (type !== 'object') return value;
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      // As a last resort, return the original reference (not ideal, but safe)
      return value as unknown as Record<string, unknown>;
    }
  };
}

export {};


