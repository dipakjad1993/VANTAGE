import type { components, paths } from './openapi';

export type { paths, components };
export type ApiSchemas = components['schemas'];

/** Small typed helper for gradual migration away from `any`. */
export type PathResponse<
  P extends keyof paths,
  M extends keyof paths[P],
  S extends number = 200,
> = paths[P][M] extends { responses: infer R }
  ? S extends keyof R
    ? R[S] extends { content: { 'application/json': infer B } }
      ? B
      : never
    : never
  : never;
