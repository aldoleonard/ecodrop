import crypto from 'crypto';
import { Response } from 'express';

interface SseTicketEntry {
  userId: string;
  expiresAt: number;
}

const TICKET_TTL_MS = 30 * 1000;
const HEARTBEAT_INTERVAL_MS = 25 * 1000;

const tickets = new Map<string, SseTicketEntry>();
const clientsByUser = new Map<string, Set<Response>>();

function pruneExpiredTickets(): void {
  const now = Date.now();
  for (const [token, entry] of tickets.entries()) {
    if (entry.expiresAt <= now) {
      tickets.delete(token);
    }
  }
}

export function issueSseTicket(userId: string): { ticket: string; expiresInSec: number } {
  pruneExpiredTickets();
  const ticket = crypto.randomBytes(24).toString('hex');
  tickets.set(ticket, {
    userId,
    expiresAt: Date.now() + TICKET_TTL_MS,
  });
  return { ticket, expiresInSec: Math.floor(TICKET_TTL_MS / 1000) };
}

export function consumeSseTicket(ticket: string): string | null {
  pruneExpiredTickets();
  const entry = tickets.get(ticket);
  if (!entry) return null;
  tickets.delete(ticket);
  if (entry.expiresAt <= Date.now()) return null;
  return entry.userId;
}

export function registerSseClient(userId: string, res: Response): () => void {
  let userSet = clientsByUser.get(userId);
  if (!userSet) {
    userSet = new Set<Response>();
    clientsByUser.set(userId, userSet);
  }
  userSet.add(res);

  res.write(
    `event: connected\ndata: ${JSON.stringify({ userId, connectedAt: new Date().toISOString() })}\n\n`
  );

  const heartbeat = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      cleanup();
    }
  }, HEARTBEAT_INTERVAL_MS);

  let cleaned = false;
  function cleanup(): void {
    if (cleaned) return;
    cleaned = true;
    clearInterval(heartbeat);
    const set = clientsByUser.get(userId);
    if (set) {
      set.delete(res);
      if (set.size === 0) {
        clientsByUser.delete(userId);
      }
    }
  }

  return cleanup;
}

export function emitToUser(userId: string, eventName: string, payload: unknown): void {
  const userSet = clientsByUser.get(userId);
  if (!userSet || userSet.size === 0) return;

  const serialized = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of userSet) {
    try {
      res.write(serialized);
    } catch {
      userSet.delete(res);
    }
  }
  if (userSet.size === 0) {
    clientsByUser.delete(userId);
  }
}

export function getActiveSseConnectionCount(userId?: string): number {
  if (userId) return clientsByUser.get(userId)?.size ?? 0;
  let total = 0;
  for (const set of clientsByUser.values()) total += set.size;
  return total;
}
