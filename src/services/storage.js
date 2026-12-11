import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { GridFSBucket, ObjectId } from 'mongodb';
import { getConfig, isServerlessEnvironment } from '../config/env.js';

function sanitizeFilename(name) {
  return path.basename(String(name || 'file')).replace(/[^a-zA-Z0-9._-]/g, '_');
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

/**
 * Uploads buffer to S3 / Cloudflare R2 using AWS Signature Version 4 (zero extra SDK dependencies).
 */
async function uploadToS3Compatible({ buffer, key, contentType, s3Config }) {
  const endpoint = s3Config.endpoint.replace(/\/+$/, '');
  const urlObj = new URL(`${endpoint}/${s3Config.bucket}/${key}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = s3Config.region || 'auto';
  const service = 's3';
  const payloadHash = crypto.createHash('sha256').update(buffer).digest('hex');

  const canonicalHeaders = `host:${urlObj.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = [
    'PUT',
    urlObj.pathname,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${s3Config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authHeader = `AWS4-HMAC-SHA256 Credential=${s3Config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(urlObj.toString(), {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'x-amz-date': amzDate,
      'x-amz-content-sha256': payloadHash,
      Authorization: authHeader,
    },
    body: buffer,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`S3/R2 upload failed (${res.status}): ${errText}`);
  }

  const publicBase = (s3Config.publicUrl || `${endpoint}/${s3Config.bucket}`).replace(/\/+$/, '');
  return { url: `${publicBase}/${key}`, storageKey: key };
}

async function uploadToCloudinary({ buffer, filename, mimeType, cloudinaryCfg }) {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'sakxu-portfolio';
  const sigStr = `folder=${folder}&timestamp=${timestamp}${cloudinaryCfg.apiSecret}`;
  const signature = crypto.createHash('sha1').update(sigStr).digest('hex');

  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), filename);
  form.append('api_key', cloudinaryCfg.apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const resourceType = mimeType.startsWith('video/') ? 'video' : mimeType.startsWith('image/') ? 'image' : 'raw';
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudinaryCfg.cloudName}/${resourceType}/upload`, {
    method: 'POST',
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloudinary upload failed: ${errText}`);
  }
  const data = await res.json();
  return { url: data.secure_url, storageKey: data.public_id };
}

export async function storeMediaFile(db, file, { folder = 'general' } = {}) {
  const cfg = getConfig();
  let provider = cfg.storageProvider || 'local';
  if (provider === 'local' && isServerlessEnvironment()) {
    // Never rely on ephemeral serverless filesystem for permanent uploads
    provider = 'gridfs';
  }

  const cleanName = sanitizeFilename(file.originalname);
  const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${cleanName}`;

  if (provider === 'cloudinary' && cfg.cloudinary.cloudName && cfg.cloudinary.apiKey && cfg.cloudinary.apiSecret) {
    const uploaded = await uploadToCloudinary({
      buffer: file.buffer,
      filename: uniqueName,
      mimeType: file.mimetype,
      cloudinaryCfg: cfg.cloudinary,
    });
    return { provider: 'cloudinary', url: uploaded.url, storageKey: uploaded.storageKey, filename: uniqueName };
  }

  if ((provider === 'r2' || provider === 's3') && cfg.s3.endpoint && cfg.s3.bucket && cfg.s3.accessKeyId) {
    const key = `${folder}/${uniqueName}`;
    const uploaded = await uploadToS3Compatible({
      buffer: file.buffer,
      key,
      contentType: file.mimetype,
      s3Config: cfg.s3,
    });
    return { provider, url: uploaded.url, storageKey: uploaded.storageKey, filename: uniqueName };
  }

  if (provider === 'gridfs') {
    const bucket = new GridFSBucket(db, { bucketName: 'media_files' });
    const uploadStream = bucket.openUploadStream(uniqueName, {
      contentType: file.mimetype,
      metadata: { folder, originalName: file.originalname },
    });
    await new Promise((resolve, reject) => {
      uploadStream.on('finish', resolve);
      uploadStream.on('error', reject);
      uploadStream.end(file.buffer);
    });
    const fileId = uploadStream.id.toString();
    return {
      provider: 'gridfs',
      url: `/media/gridfs/${fileId}`,
      storageKey: fileId,
      filename: uniqueName,
    };
  }

  // Local FS (VPS / Docker)
  const targetDir = path.join(cfg.localUploadDir, sanitizeFilename(folder));
  fs.mkdirSync(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, uniqueName);
  fs.writeFileSync(targetPath, file.buffer);
  return {
    provider: 'local',
    url: `/uploads/${sanitizeFilename(folder)}/${uniqueName}`,
    storageKey: `${sanitizeFilename(folder)}/${uniqueName}`,
    filename: uniqueName,
  };
}

export async function deleteStoredMedia(db, mediaDoc) {
  const cfg = getConfig();
  if (!mediaDoc) return;
  if (mediaDoc.provider === 'local' && mediaDoc.storageKey) {
    const targetPath = path.join(cfg.localUploadDir, mediaDoc.storageKey);
    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
  } else if (mediaDoc.provider === 'gridfs' && mediaDoc.storageKey) {
    try {
      const bucket = new GridFSBucket(db, { bucketName: 'media_files' });
      await bucket.delete(new ObjectId(mediaDoc.storageKey));
    } catch {
      // Ignore if already deleted
    }
  }
}
