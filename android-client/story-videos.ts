// Android-only story media adapter.
//
// Cinematic videos, narration and music remain in legacy Lovable Storage
// and have not yet been migrated to Firebase Storage.
//
// Returning undefined activates the story player's existing illustrated
// mode, which uses locally bundled story images.
//
// Restore cinematic manifests only after their Firebase assets are verified.

export type StoryVideoManifest = {
  videos: string[];
  narrations: Record<string, string[]>;
  music?: string[];
};

export const STORY_VIDEO_MANIFESTS:
  Record<string, StoryVideoManifest | undefined> = {};

export function getStoryVideoManifest(
  _id: string,
): StoryVideoManifest | undefined {
  return undefined;
}
