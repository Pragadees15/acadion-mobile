import {InteractionManager} from 'react-native';

/**
 * Performance optimization utilities
 */

// Debounce function for search inputs and frequent operations
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout;

  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
}

// Throttle function for scroll events and animations
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;

  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  };
}

// Run function after interactions complete
export function runAfterInteractions<T>(func: () => T): Promise<T> {
  return new Promise((resolve) => {
    InteractionManager.runAfterInteractions(() => {
      resolve(func());
    });
  });
}

// Memoize expensive computations
export function memoize<TArgs extends any[], TReturn>(
  fn: (...args: TArgs) => TReturn,
  keyFn?: (...args: TArgs) => string
): (...args: TArgs) => TReturn {
  const cache = new Map<string, TReturn>();

  return (...args: TArgs): TReturn => {
    const key = keyFn ? keyFn(...args) : JSON.stringify(args);

    if (cache.has(key)) {
      return cache.get(key)!;
    }

    const result = fn(...args);
    cache.set(key, result);
    return result;
  };
}

// Batch multiple operations
export function batchOperations<T>(
  operations: (() => T)[],
  batchSize: number = 10,
  delay: number = 0
): Promise<T[]> {
  return new Promise((resolve) => {
    const results: T[] = [];
    let currentIndex = 0;

    const processBatch = () => {
      const endIndex = Math.min(currentIndex + batchSize, operations.length);

      for (let i = currentIndex; i < endIndex; i++) {
        results.push(operations[i]());
      }

      currentIndex = endIndex;

      if (currentIndex < operations.length) {
        setTimeout(processBatch, delay);
      } else {
        resolve(results);
      }
    };

    processBatch();
  });
}

// Optimize list rendering for large datasets
export function createVirtualizedData<T>(
  data: T[],
  itemHeight: number,
  containerHeight: number,
  scrollOffset: number = 0
): {
  visibleItems: T[];
  startIndex: number;
  endIndex: number;
  totalHeight: number;
} {
  const visibleCount = Math.ceil(containerHeight / itemHeight);
  const buffer = Math.floor(visibleCount * 0.5); // 50% buffer

  const startIndex = Math.max(0, Math.floor(scrollOffset / itemHeight) - buffer);
  const endIndex = Math.min(data.length - 1, startIndex + visibleCount + buffer * 2);

  return {
    visibleItems: data.slice(startIndex, endIndex + 1),
    startIndex,
    endIndex,
    totalHeight: data.length * itemHeight,
  };
}

// Memory-efficient image loading (React Native compatible)
export function preloadImages(urls: string[]): Promise<void[]> {
  // Note: This is a placeholder for React Native image preloading
  // In React Native, you would use Image.prefetch() or similar
  return Promise.all(
    urls.map(url =>
      new Promise<void>((resolve) => {
        // For React Native, implement actual image preloading here
        // Example: Image.prefetch(url).then(() => resolve()).catch(() => resolve());
        console.log(`Preloading image: ${url}`);
        resolve();
      })
    )
  );
}

// Performance monitoring
export class PerformanceMonitor {
  private static marks: Map<string, number> = new Map();
  private static measurements: Map<string, number[]> = new Map();

  static mark(name: string): void {
    this.marks.set(name, Date.now());
  }

  static measure(name: string, startMark: string): number {
    const startTime = this.marks.get(startMark);
    if (!startTime) {
      console.warn(`Performance mark '${startMark}' not found`);
      return 0;
    }

    const duration = Date.now() - startTime;

    if (!this.measurements.has(name)) {
      this.measurements.set(name, []);
    }
    this.measurements.get(name)!.push(duration);

    console.log(`Performance: ${name} took ${duration}ms`);
    return duration;
  }

  static getAverageTime(name: string): number {
    const measurements = this.measurements.get(name);
    if (!measurements || measurements.length === 0) return 0;

    return measurements.reduce((sum, time) => sum + time, 0) / measurements.length;
  }

  static clearMeasurements(): void {
    this.marks.clear();
    this.measurements.clear();
  }

  static getReport(): Record<string, {count: number; average: number; total: number}> {
    const report: Record<string, {count: number; average: number; total: number}> = {};

    for (const [name, measurements] of this.measurements) {
      const total = measurements.reduce((sum, time) => sum + time, 0);
      report[name] = {
        count: measurements.length,
        average: total / measurements.length,
        total,
      };
    }

    return report;
  }
}

// React Native specific optimizations
export const ReactNativeOptimizations = {
  // Optimize FlatList rendering
  getItemLayout: (itemHeight: number) => (data: any, index: number) => ({
    length: itemHeight,
    offset: itemHeight * index,
    index,
  }),

  // Key extractor for lists
  keyExtractor: (item: any, index: number) => {
    return item?.id || item?.key || `item-${index}`;
  },

  // Remove clipped subviews for better performance
  removeClippedSubviews: true,

  // Optimize text rendering
  textProps: {
    allowFontScaling: false,
    maxFontSizeMultiplier: 1.2,
  },

  // Image optimization props
  imageProps: {
    resizeMode: 'cover' as const,
    fadeDuration: 200,
  },
};

// Memory management utilities
export const MemoryManager = {
  // Clear large objects from memory
  clearLargeObjects: (objects: any[]) => {
    objects.forEach(obj => {
      if (obj && typeof obj === 'object') {
        Object.keys(obj).forEach(key => {
          delete obj[key];
        });
      }
    });
  },

  // Monitor memory usage (development only)
  logMemoryUsage: () => {
    if (__DEV__ && (global as any).performance?.memory) {
      const memory = (global as any).performance.memory;
      console.log('Memory Usage:', {
        used: Math.round(memory.usedJSHeapSize / 1024 / 1024) + ' MB',
        total: Math.round(memory.totalJSHeapSize / 1024 / 1024) + ' MB',
        limit: Math.round(memory.jsHeapSizeLimit / 1024 / 1024) + ' MB',
      });
    }
  },
};
