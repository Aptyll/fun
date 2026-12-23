declare const __FILES__: Record<string, [bytes: number, version: string]>; // filled in by tools/pack.ts

/** Address of a file in public/models or public/textures. The version keeps browsers from mixing files of two releases. */
export function url(path: string) {
  const v = __FILES__[path]?.[1];
  return `${import.meta.env.BASE_URL}${path}${v ? `?v=${v}` : ''}`;
}

export const size = (path: string) => __FILES__[path]?.[0] ?? 0;
