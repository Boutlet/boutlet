// Keep this pure helper identical in Server and WebApp (including browser detection).
// URLs carry identifiers, not prose. Unicode paths and query strings must be
// excluded too; sentence punctuation still separates the surrounding body text.
const CONTENT_URL_PATTERN =
  /(?:https?:\/\/|ftp:\/\/|www\.|\/\/(?=[\p{L}\p{N}-]+\.))[^\s<>"`，。！？、（）【】「」『』《》〈〉“”‘’]+/giu;

export function stripUrlsForLanguageDetection(input: string): string {
  return input.replace(CONTENT_URL_PATTERN, ' ');
}
