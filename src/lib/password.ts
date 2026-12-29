import crypto from "node:crypto";

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(plain, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(plain: string, storedHash: string): boolean {
  if (!storedHash || typeof plain !== "string") return false;

  if (storedHash.startsWith("scrypt$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 3) return false;
    const [, salt, hexHash] = parts;
    const expected = Buffer.from(hexHash, "hex");
    const actual = crypto.scryptSync(plain, salt, expected.length);
    return (
      expected.length === actual.length &&
      crypto.timingSafeEqual(expected, actual)
    );
  }

  // Compatibility with legacy "salt:hexHash" scrypt/sha256 formats if imported from an older table
  if (storedHash.includes(":") && !storedHash.startsWith("$2")) {
    const [salt, hexHash] = storedHash.split(":");
    if (salt && hexHash && /^[0-9a-f]+$/i.test(hexHash)) {
      try {
        const expected = Buffer.from(hexHash, "hex");
        const scryptCandidate = crypto.scryptSync(plain, salt, expected.length);
        if (
          expected.length === scryptCandidate.length &&
          crypto.timingSafeEqual(expected, scryptCandidate)
        ) {
          return true;
        }
        const shaCandidate = crypto
          .createHash("sha256")
          .update(`${salt}:${plain}`)
          .digest();
        if (
          expected.length === shaCandidate.length &&
          crypto.timingSafeEqual(expected, shaCandidate)
        ) {
          return true;
        }
      } catch {
        return false;
      }
    }
  }

  return false;
}
