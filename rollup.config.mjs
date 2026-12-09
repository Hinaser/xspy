import terser from "@rollup/plugin-terser";
import typescript from "@rollup/plugin-typescript";

const variants = [
  {tsconfig: "tsconfig.json", dev: "dist/xspy.js", prod: "dist/xspy.min.js"},
  {tsconfig: "tsconfig.es5.json", dev: "dist/xspy.es5.js", prod: "dist/xspy.es5.min.js"},
];

/**
 * `rollup -c` builds the unminified bundles used by the tests.
 * `rollup -c --configProd` builds the minified bundles that are published.
 * @param {{configProd?: boolean}} args
 * @returns {import("rollup").RollupOptions[]}
 */
export default (args) => {
  const prod = Boolean(args.configProd);
  
  return variants.map((variant) => ({
    input: "src/index.ts",
    plugins: [
      typescript({tsconfig: variant.tsconfig, noEmitOnError: true}),
    ],
    output: {
      file: prod ? variant.prod : variant.dev,
      format: "umd",
      name: "xspy",
      exports: "default",
      sourcemap: true,
      plugins: prod ? [
        terser({
          mangle: {
            properties: {
              regex: /^_.+/,
            },
          },
        }),
      ] : [],
    },
  }));
};
