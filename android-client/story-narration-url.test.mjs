import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const source = readFileSync(
  new URL("./story-narration-url.ts", import.meta.url),
  "utf8",
);

const js = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  },
}).outputText;

const module = { exports: {} };
new Function("module", "exports", js)(
  module,
  module.exports,
);

const {
  storyNarrationUrl,
  STORY_NARRATION_IDS,
  STORY_NARRATION_LANGUAGES,
} = module.exports;

test("every configured story and language resolves ten scenes", () => {
  let count = 0;

  for (const story of STORY_NARRATION_IDS) {
    for (const language of STORY_NARRATION_LANGUAGES) {
      for (let scene = 0; scene < 10; scene++) {
        const url = storyNarrationUrl(story, language, scene);

        assert.ok(url);
        assert.ok(url.endsWith(
          `/${story}/${language}/scene-${String(scene + 1).padStart(2, "0")}.mp3`
        ));

        count++;
      }
    }
  }

  assert.equal(count, 600);
});

test("invalid story, language, and scene are rejected", () => {
  assert.equal(storyNarrationUrl("unknown", "en", 0), null);
  assert.equal(storyNarrationUrl("musa", "xx", 0), null);
  assert.equal(storyNarrationUrl("musa", "en", -1), null);
  assert.equal(storyNarrationUrl("musa", "en", 10), null);
  assert.equal(storyNarrationUrl("musa", "en", 1.5), null);
});
