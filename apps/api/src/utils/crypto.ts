import crypto from 'node:crypto';

let cachedKey: Buffer | null = null;

export function getAttachmentKey(): Buffer {
  if (cachedKey) return cachedKey;
  const hex = process.env.ATTACHMENT_ENCRYPTION_KEY ?? '';
  if (/^[0-9a-fA-F]{64}$/.test(hex)) {
    cachedKey = Buffer.from(hex, 'hex');
    return cachedKey;
  }
  if ((process.env.NODE_ENV ?? 'development') === 'production') {
    throw new Error(
      'ATTACHMENT_ENCRYPTION_KEY requis en production (64 caractères hexadécimaux, 32 octets — ex: openssl rand -hex 32)',
    );
  }
  console.warn(
    '⚠️ ATTACHMENT_ENCRYPTION_KEY absent — clé éphémère générée (dev) : les fichiers chiffrés seront illisibles après redémarrage',
  );
  cachedKey = crypto.randomBytes(32);
  return cachedKey;
}

export function encryptBuffer(plain: Buffer): Buffer {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAttachmentKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]);
}

export function decryptBuffer(data: Buffer): Buffer {
  const iv = data.subarray(0, 16);
  const tag = data.subarray(16, 32);
  const encrypted = data.subarray(32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', getAttachmentKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}
