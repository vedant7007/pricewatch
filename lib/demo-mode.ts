// Single source of truth for whether the demo affordances are available in this build.

/**
 * Demo mode is on in development, and can be switched on for one deployed instance with
 * NEXT_PUBLIC_PRICEWATCH_DEMO=1. Both values are inlined at build time, so when the flag
 * is absent the demo strip is removed from the client bundle rather than merely hidden,
 * and the scenario route returns 404.
 */
export const DEMO_ENABLED =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_PRICEWATCH_DEMO === "1";
