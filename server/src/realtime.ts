import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { EVENTS, type OutingView } from '@shared/types';

let io: Server | undefined;

const room = (outingId: string) => `outing:${outingId}`;

export function initRealtime(httpServer: HttpServer) {
  io = new Server(httpServer);
  io.on('connection', (socket) => {
    socket.on(EVENTS.join, (outingId: unknown) => {
      if (typeof outingId === 'string') socket.join(room(outingId));
    });
    socket.on(EVENTS.leave, (outingId: unknown) => {
      if (typeof outingId === 'string') socket.leave(room(outingId));
    });
  });
}

/**
 * Pushes the fresh aggregate to everyone viewing the outing.
 * The client that made the change already has it from the HTTP response, so it's excluded.
 */
export function broadcastOuting(view: OutingView, exceptSocketId?: string) {
  if (!io) return;
  const target = exceptSocketId ? io.to(room(view.id)).except(exceptSocketId) : io.to(room(view.id));
  target.emit(EVENTS.updated, view);
}
