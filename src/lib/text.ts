/**
 * Tidies a typed name or address so the same words are always stored the same
 * way: single spaces, and one spelling for letters that Unicode can write in
 * two ways (ज़ as one character or as ज plus a dot).
 */
export function tidyText(value: string) {
  return value.normalize("NFC").replace(/\s+/g, " ").trim();
}

/** Hindi digits to the ones we store: "९८७६" -> "9876". */
export function latinDigits(value: string) {
  return value.replace(/[०-९]/g, (digit) =>
    String(digit.charCodeAt(0) - "०".charCodeAt(0)),
  );
}
