import net from 'node:net';
import tls from 'node:tls';
import { getConfig } from '../config/env.js';

/**
 * Lightweight Cache Service supporting:
 * 1. Optional Redis (via REDIS_URL using native RESP2 over TCP/TLS, zero external deps)
 * 2. Automatic fallback to bounded in-memory LRU + TTL cache
 */
class CacheService {
  constructor(maxEntries = 500) {
    this.maxEntries = maxEntries;
    this.memory = new Map();
  }

  async get(key) {
    const redisUrl = getConfig().redisUrl;
    if (redisUrl) {
      try {
        const res = await this._redisCommand(redisUrl, ['GET', key]);
        if (res === null || res === undefined) return null;
        return JSON.parse(res);
      } catch {
        // Fallback to memory cache if Redis is temporarily unreachable
      }
    }
    const entry = this.memory.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.memory.delete(key);
      return null;
    }
    // Refresh LRU order
    this.memory.delete(key);
    this.memory.set(key, entry);
    return entry.value;
  }

  async set(key, value, ttlSeconds = 300) {
    const serialized = JSON.stringify(value);
    const redisUrl = getConfig().redisUrl;
    if (redisUrl) {
      try {
        await this._redisCommand(redisUrl, ['SET', key, serialized, 'EX', String(ttlSeconds)]);
        return;
      } catch {
        // Fallback to memory
      }
    }
    if (this.memory.size >= this.maxEntries) {
      const oldestKey = this.memory.keys().next().value;
      if (oldestKey !== undefined) this.memory.delete(oldestKey);
    }
    this.memory.set(key, {
      value,
      expiresAt: ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : 0,
    });
  }

  async del(key) {
    this.memory.delete(key);
    const redisUrl = getConfig().redisUrl;
    if (redisUrl) {
      try {
        await this._redisCommand(redisUrl, ['DEL', key]);
      } catch {
        // Ignore
      }
    }
  }

  async invalidatePrefix(prefix) {
    for (const k of this.memory.keys()) {
      if (k.startsWith(prefix)) this.memory.delete(k);
    }
    const redisUrl = getConfig().redisUrl;
    if (redisUrl) {
      try {
        const keys = await this._redisCommand(redisUrl, ['KEYS', `${prefix}*`]);
        if (Array.isArray(keys) && keys.length > 0) {
          await this._redisCommand(redisUrl, ['DEL', ...keys]);
        }
      } catch {
        // Ignore
      }
    }
  }

  _encodeResp(args) {
    let out = `*${args.length}\r\n`;
    for (const arg of args) {
      const str = String(arg);
      out += `$${Buffer.byteLength(str)}\r\n${str}\r\n`;
    }
    return out;
  }

  _redisCommand(urlStr, args) {
    return new Promise((resolve, reject) => {
      const parsed = new URL(urlStr);
      const isTls = parsed.protocol === 'rediss:';
      const port = Number(parsed.port || (isTls ? 6380 : 6379));
      const host = parsed.hostname;
      const password = decodeURIComponent(parsed.password || '');
      const username = decodeURIComponent(parsed.username || '');

      const socket = isTls
        ? tls.connect({ host, port, rejectUnauthorized: true })
        : net.connect({ host, port });

      socket.setTimeout(1500);
      let buffer = '';
      let authed = !password;
      let sentCommand = false;

      const finish = (err, val) => {
        socket.destroy();
        if (err) reject(err);
        else resolve(val);
      };

      socket.on('connect', () => {
        if (password) {
          const authArgs = username ? ['AUTH', username, password] : ['AUTH', password];
          socket.write(this._encodeResp(authArgs));
        } else {
          sentCommand = true;
          socket.write(this._encodeResp(args));
        }
      });

      socket.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        if (!authed) {
          const idx = buffer.indexOf('\r\n');
          if (idx === -1) return;
          const line = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          if (line.startsWith('-')) return finish(new Error(line.slice(1)));
          authed = true;
          sentCommand = true;
          socket.write(this._encodeResp(args));
          if (!buffer) return;
        }
        if (sentCommand) {
          const parsedResp = this._parseResp(buffer);
          if (parsedResp.done) {
            if (parsedResp.error) finish(new Error(parsedResp.error));
            else finish(null, parsedResp.value);
          }
        }
      });

      socket.on('error', (err) => finish(err));
      socket.on('timeout', () => finish(new Error('Redis command timeout')));
    });
  }

  _parseResp(buf) {
    const idx = buf.indexOf('\r\n');
    if (idx === -1) return { done: false };
    const prefix = buf[0];
    const line = buf.slice(1, idx);
    if (prefix === '+') return { done: true, value: line };
    if (prefix === '-') return { done: true, error: line };
    if (prefix === ':') return { done: true, value: Number(line) };
    if (prefix === '$') {
      const len = Number(line);
      if (len === -1) return { done: true, value: null };
      const start = idx + 2;
      if (buf.length < start + len + 2) return { done: false };
      return { done: true, value: buf.slice(start, start + len) };
    }
    if (prefix === '*') {
      const count = Number(line);
      if (count === -1) return { done: true, value: null };
      const items = [];
      let cursor = idx + 2;
      for (let i = 0; i < count; i++) {
        const sub = this._parseResp(buf.slice(cursor));
        if (!sub.done) return { done: false };
        items.push(sub.value);
        const nextCr = buf.indexOf('\r\n', cursor);
        if (buf[cursor] === '$') {
          const l = Number(buf.slice(cursor + 1, nextCr));
          cursor = l === -1 ? nextCr + 2 : nextCr + 2 + l + 2;
        } else {
          cursor = nextCr + 2;
        }
      }
      return { done: true, value: items };
    }
    return { done: true, value: null };
  }
}

export const cache = new CacheService();
