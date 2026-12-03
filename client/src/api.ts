// Typed RPC client. Types come straight from `server/src/actions.ts` — no
// codegen. `createActionClient` returns a proxy that POSTs `{action, args}`
// to `./actions` and returns the typed response.
//
// `import type { Actions }` is type-only by design: the client bundle never
// pulls in any server runtime (bun:sqlite, file APIs, etc.). With
// `verbatimModuleSyntax: true`, dropping `type` is a compile error.
//
// GitHub Pages edition: when this bundle runs as the static site
// (see edition.ts), there is no `./actions` server — the same typed
// surface is answered in the browser by the static backend
// (staticBackend.ts: Supabase Auth/tables + the shipped question
// banks), loaded lazily so the hosted edition's behavior is unchanged.

import type { Actions } from "../../server/src/actions";
import { createActionClient } from "@hatch/space-sdk/client";
import { isStaticEdition } from "./edition";

type ActionClient = ReturnType<typeof createActionClient<typeof Actions>>;

const serverClient = createActionClient<typeof Actions>();

let staticClientPromise: Promise<ActionClient> | null = null;

function loadStaticClient(): Promise<ActionClient> {
  if (!staticClientPromise) {
    staticClientPromise = import("./staticBackend").then(({ dispatchStaticAction }) => {
      const proxy = new Proxy(
        {},
        {
          get(_target, prop) {
            if (typeof prop !== "string") return undefined;
            return (args: Record<string, unknown>) => dispatchStaticAction(prop, args ?? {});
          },
        },
      );
      return proxy as unknown as ActionClient;
    });
  }
  return staticClientPromise;
}

export const api: ActionClient = new Proxy(
  {},
  {
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      if (!isStaticEdition()) {
        const client = serverClient as unknown as Record<string, unknown>;
        return client[prop];
      }
      return async (args: Record<string, unknown>) => {
        const client = (await loadStaticClient()) as unknown as Record<
          string,
          (a: Record<string, unknown>) => Promise<unknown>
        >;
        const fn = client[prop];
        if (!fn) throw new Error(`unknown action: ${prop}`);
        return fn(args ?? {});
      };
    },
  },
) as unknown as ActionClient;

// Re-exported for convenience so client code can do
//
//     import { api, type ApiResponse } from "./api";
//     type Article = ApiResponse<typeof api, "listArticles">["articles"][number];
//
// They are also available directly from "@hatch/space-sdk/client".
export type { ApiRequest, ApiResponse } from "@hatch/space-sdk/client";
