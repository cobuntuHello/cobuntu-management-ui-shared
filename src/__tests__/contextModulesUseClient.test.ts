import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Every module that creates a React context is a client module.
 *
 * src/index.ts re-exports almost everything, and host apps import the package
 * root from server-only code too (the community app's nav helpers, reached from
 * its blog share image). React's server build has no createContext, so a
 * module that calls it when it loads, without "use client", crashes those
 * routes at build time. That is how src/lib/sharedRoutes.ts broke the app's
 * production build on 17 Dec 2026: "(0, f.createContext) is not a function".
 * With the directive the server only sees a reference to the module.
 */

const SRC = join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.d\.ts$/.test(name) ? [path] : [];
  });
}

/** The first statement, after comments and blank lines. */
function firstStatement(source: string): string {
  const withoutComments = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  return withoutComments.trim().split("\n")[0].trim();
}

describe('modules that create a React context say "use client"', () => {
  const creators = sourceFiles(SRC).filter((f) => /\bcreateContext\s*[<(]/.test(readFileSync(f, "utf8")));

  it("finds the context modules (the scan itself works)", () => {
    expect(creators.map((f) => relative(SRC, f))).toContain(join("lib", "sharedRoutes.ts"));
  });

  it.each(creators.map((f) => [relative(SRC, f), f]))("%s", (_name, file) => {
    expect(firstStatement(readFileSync(file, "utf8"))).toMatch(/^["']use client["'];?$/);
  });
});
