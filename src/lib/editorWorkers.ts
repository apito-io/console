/**
 * Gives the GraphQL editor its background workers.
 *
 * Only in a built console: the dev server cannot prepare the GraphQL worker. The editor then works
 * without it and logs one error. Loaded on the side, so a failure here never stops the app.
 */
if (import.meta.env.PROD) {
  // @ts-expect-error -- the package ships an empty types file for this path
  import("graphiql/setup-workers/vite").catch((error: unknown) => {
    console.error("The editor's workers could not be loaded", error);
  });
}
