import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { EVENTS, type OutingView } from '@shared/types';
import { outingKey, responseKey } from './keys';

// One shared connection for the whole app (same origin; Vite proxies /socket.io in dev).
export const socket = io();

/** Joins the outing's room and writes pushed updates straight into the query cache. */
export function useOutingSocket(outingId: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const join = () => socket.emit(EVENTS.join, outingId);
    const onUpdated = (view: OutingView) => {
      if (view.id !== outingId) return;
      // If our own save is in flight, don't clobber the optimistic state;
      // that save's response will carry a fresh snapshot anyway.
      if (queryClient.isMutating({ mutationKey: responseKey(outingId) }) > 0) return;
      queryClient.setQueryData(outingKey(outingId), view);
    };

    if (socket.connected) join();
    socket.on('connect', join); // also re-joins after a reconnect
    socket.on(EVENTS.updated, onUpdated);
    return () => {
      socket.emit(EVENTS.leave, outingId);
      socket.off('connect', join);
      socket.off(EVENTS.updated, onUpdated);
    };
  }, [outingId, queryClient]);
}
