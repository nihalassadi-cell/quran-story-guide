import type { Firestore } from "firebase-admin/firestore";

import type { NarrationRequest } from "./narration-contract";

import {
  completeNarrationTransaction,
} from "./narration-firestore";

import {
  verifyNarrationAudioIdentity,
  type NarrationStorageReader,
} from "./narration-storage";

export async function completeVerifiedNarration(
  db: Firestore,
  storage: NarrationStorageReader,
  input: {
    uid: string;
    requestId: string;
    narration: NarrationRequest;
    now: Date;
  },
) {
  // Verify the audio object before changing Firestore usage.
  // If Storage is missing, invalid, or unavailable, propagate
  // the error and leave the reservation unresolved.
  const verified = await verifyNarrationAudioIdentity(
    storage,
    input.narration,
  );

  // Transaction validates ownership, reservation, and state.
  // No external Storage calls occur inside the transaction.
  const attempt = await completeNarrationTransaction(
    db,
    {
      ...input,
      audioGeneration: verified.generation,
    },
  );

  if (attempt.storagePath !== verified.path) {
    throw new Error("verified_audio_path_mismatch");
  }

  return {
    attempt,
    audio: verified,
  };
}
