import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    /**
     * Normalized to a literal so the value is always statically known at build time. An
     * unset NEXT_PUBLIC_ variable is left as a runtime lookup, which the bundler cannot
     * fold, and the demo components would then survive tree shaking in a build that never
     * uses them.
     */
    NEXT_PUBLIC_PRICEWATCH_DEMO: process.env.NEXT_PUBLIC_PRICEWATCH_DEMO === "1" ? "1" : "0",
  },
};

export default nextConfig;
