import type { DecodedIdToken } from "firebase-admin/auth";

export const MAX_NARRATION_REQUEST_BYTES = 16 * 1024;

export type NarrationIdentity = {
  uid: string;
  emailVerified: boolean;
};

export function validateNarrationIdentity(
  token: Pick<DecodedIdToken, "uid" | "email_verified"> | null,
): NarrationIdentity {
  if (
    !token ||
    typeof token.uid !== "string" ||
    !token.uid.trim()
  ) {
    throw new Error("authentication_required");
  }

  if (token.email_verified !== true) {
    throw new Error("email_verification_required");
  }

  return {
    uid: token.uid,
    emailVerified: true,
  };
}

export function validateNarrationBodySize(
  bytes: number,
): void {
  if (!Number.isSafeInteger(bytes) || bytes < 0) {
    throw new Error("invalid_body_size");
  }

  if (bytes > MAX_NARRATION_REQUEST_BYTES) {
    throw new Error("request_too_large");
  }
}
