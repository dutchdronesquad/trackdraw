import type { FeedbackCategory } from "@/lib/feedback";

export const contactEmail = "info@trackdraw.app";

export type ContactTopic = FeedbackCategory | "collaboration" | "account";

/** Problems and ideas belong in the public tracker, everything else in email. */
export function isPublicTopic(
  topic: ContactTopic
): topic is Extract<FeedbackCategory, "bug" | "idea"> {
  return topic === "bug" || topic === "idea";
}

export function buildContactEmailUrl(subject: string, message: string) {
  // Mail apps read "+" literally, so spaces must be percent-encoded.
  return `mailto:${contactEmail}?subject=${encodeURIComponent(subject.trim())}&body=${encodeURIComponent(message.trim().replace(/\r?\n/g, "\r\n"))}`;
}
