/*
 * One rule for a question's length, shared by the Ask page, the Ask panel and
 * the home ask bar. The API accepts 500 UTF-16 units, so the cut is made in
 * those units, but never between the two halves of a surrogate pair: a lone
 * half makes encodeURIComponent throw.
 */

export const MAX_QUESTION_CHARS = 500;

export function clampQuestion(text: string): string {
  const q = text.trim();
  if (q.length <= MAX_QUESTION_CHARS) return q;
  const last = q.charCodeAt(MAX_QUESTION_CHARS - 1);
  const splitsPair = last >= 0xd800 && last <= 0xdbff;
  // trimEnd so clamping twice gives the same text (the auto-ask mark compares them).
  return q.slice(0, splitsPair ? MAX_QUESTION_CHARS - 1 : MAX_QUESTION_CHARS).trimEnd();
}

/*
 * A link to /ask?q= from anywhere only fills in the question. The Ask panel
 * asks by itself only when KitePulse's own ask bar sent the visitor there,
 * which it marks in this tab's sessionStorage just before navigating.
 */
const AUTO_ASK_KEY = "kitepulse:auto-ask";

export function markAutoAsk(question: string): void {
  try {
    sessionStorage.setItem(AUTO_ASK_KEY, question);
  } catch {
    // Storage blocked: the panel then waits for a click, which is safe.
  }
}

/** True once for the question the ask bar marked; the mark is used up. */
export function takeAutoAsk(question: string): boolean {
  try {
    const marked = sessionStorage.getItem(AUTO_ASK_KEY);
    sessionStorage.removeItem(AUTO_ASK_KEY);
    return marked === question;
  } catch {
    return false;
  }
}
