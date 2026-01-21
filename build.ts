/// <reference lib="deno.ns" />

import { ensureDir } from "https://deno.land/std@0.224.0/fs/ensure_dir.ts";
import * as sass from "npm:sass";
import { build } from "https://deno.land/x/dnt@0.40.0/mod.ts";
import { rollup } from "npm:rollup";
import terserMod from "npm:@rollup/plugin-terser";

const terser = terserMod as unknown as typeof terserMod.default;

const stripJsonComments = (text: string): string =>
  text
    .replace(/\/\/.*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");

type ObsidianManifest = {
  id: string;
  version: string;
};
const obsidianConfTxt = await Deno.readTextFile("./manifest.json");
const obsidianConf: ObsidianManifest = JSON.parse(obsidianConfTxt);

type EnvConfig = {
  directOutput: boolean;
};
const envConfigTxt = await Deno.readTextFile("./env.jsonc");
const envConfig: EnvConfig = JSON.parse(stripJsonComments(envConfigTxt));

async function exists(path: string): Promise<boolean> {
  try {
    await Deno.stat(path);
    return true;
  } catch (err) {
    // 不存在文件, 鏈結到不存在文件
    if (err instanceof Deno.errors.NotFound) {
      return false;
    }
    // 其他可能是 權限錯誤, IO 錯誤
    throw err;
  }
}

await build({
  entryPoints: ["./src/main.ts"],
  outDir: "./target/npm",

  typeCheck: "both", // TS 檢查
  compilerOptions: {
    lib: [
      "ES2021", // 依據建議, 但好像沒有用
      "DOM",
    ],
  },

  // 控制哪些格式要產出
  scriptModule: false, // 不輸出 CommonJS
  declaration: false, // 不輸出 .d.ts 型別檔
  test: false, // 不輸出測試檔

  shims: {
    deno: true, // 如果用到 Deno API，就需要加 shims
  },

  package: {
    name: obsidianConf.id,
    version: obsidianConf.version,
  },

  async postBuild(): Promise<void> {
    const isDirectOutput = envConfig.directOutput;

    if (!isDirectOutput) {
      await ensureDir("./target/obsidian");

      Deno.copyFileSync(
        "./manifest.json",
        "./target/obsidian/manifest.json",
      );
    } else {
      console.log("[dnt.postBuild] 直接導出至專案目錄. (`directOutput`)");
    }

    const scssInputFile = "./src/styles.scss";
    if (await exists(scssInputFile)) {
      console.log("[dnt.postBuild] 開始編譯 SCSS ...");

      // SCSS 檔案路徑
      const inputFile = scssInputFile;
      const outputFile = isDirectOutput
        ? "./styles.css"
        : "./target/obsidian/styles.css";
      const mapFile = "./styles.css.map";

      // 編譯 SCSS
      const result = sass.compile(inputFile, {
        style: isDirectOutput ? "expanded" : "compressed",
        sourceMap: isDirectOutput, // 是否啟用 source map
      });

      // 將 CSS 輸出
      await Deno.writeTextFile(outputFile, result.css);
      console.log(`[dnt.postBuild] 輸出: ${outputFile}.`);

      // 將 source map 輸出
      if (typeof result.sourceMap === "object") {
        await Deno.writeTextFile(
          mapFile,
          JSON.stringify(result.sourceMap, null, 2),
        );
        console.log(`[dnt.postBuild] 輸出: ${mapFile}.`);
      }

      console.log("[dnt.postBuild] 編譯 SCSS 結束.");
    }

    console.log("[dnt.postBuild] 開始執行 Rollup 編譯 ...");
    {
      const isDev = isDirectOutput;
      const bundle = await rollup({
        input: "./target/npm/esm/main.js",
        plugins: [
          terser({
            compress: !isDev, // 是否進行語法壓縮
            mangle: !isDev, // 是否改變變數名稱
            format: {
              beautify: isDev, // 是否對排版美化
              comments: false, // 是否有註解
              indent_level: 2,
            },
          }),
        ],
        external: [
          "obsidian",
        ],
      });

      await bundle.write({
        file: isDirectOutput ? "./main.js" : "./target/obsidian/main.js",
        format: "cjs",
        sourcemap: isDirectOutput,
      });

      await bundle.close();
    }
    console.log("[dnt.postBuild] Rollup 編譯完成.");
  },
});
