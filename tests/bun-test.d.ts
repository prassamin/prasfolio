declare module "bun:test" {
  export function describe(name: string, fn: () => void): void;
  export function it(name: string, fn: () => void | Promise<void>): void;
  export function expect<T>(actual: T): {
    toBe(expected: unknown): void;
    toEqual(expected: unknown): void;
    toContain(expected: unknown): void;
    toBeDefined(): void;
    not: {
      toContain(expected: unknown): void;
      toBe(expected: unknown): void;
    };
  };
  export const mock: {
    module(specifier: string, factory: () => Record<string, unknown>): void;
  };
}
