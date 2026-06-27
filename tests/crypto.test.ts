import { encrypt, decrypt, sha256 } from '../src/utils/crypto';
import { hashSecret, verifySecret } from '../src/utils/password';

describe('AES encryption (Data Encryption)', () => {
  it('encrypts and decrypts back to the original (reversible)', () => {
    const plain = '22200011122';
    const cipher = encrypt(plain);
    expect(cipher).not.toContain(plain);
    expect(cipher).toContain(':'); // iv:cipher format
    expect(decrypt(cipher)).toBe(plain);
  });

  it('produces a different ciphertext each time (random IV)', () => {
    const a = encrypt('hello world');
    const b = encrypt('hello world');
    expect(a).not.toBe(b);
    expect(decrypt(a)).toBe('hello world');
    expect(decrypt(b)).toBe('hello world');
  });

  it('throws on malformed payload', () => {
    expect(() => decrypt('not-valid')).toThrow();
  });
});

describe('SHA-256 hashing (Data Hashing)', () => {
  it('is deterministic (same input => same output)', () => {
    expect(sha256('abc')).toBe(sha256('abc'));
  });

  it('produces fixed 64-char hex output and is unique per input', () => {
    const h = sha256('abc');
    expect(h).toHaveLength(64);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(sha256('abc')).not.toBe(sha256('abd'));
  });
});

describe('bcrypt password/PIN hashing', () => {
  it('hashes and verifies correctly', async () => {
    const hash = await hashSecret('1234');
    expect(hash).not.toBe('1234');
    expect(await verifySecret('1234', hash)).toBe(true);
    expect(await verifySecret('0000', hash)).toBe(false);
  });
});
