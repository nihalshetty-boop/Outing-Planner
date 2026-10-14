import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OutingView, Selection } from '@shared/types';
import { api } from './api';
import { outingKey, responseKey } from './keys';
import { storage } from './storage';

export function useOuting(id: string) {
  return useQuery({ queryKey: outingKey(id), queryFn: () => api.getOuting(id) });
}

function withSelection(view: OutingView, name: string, selection: Selection): OutingView {
  const others = view.participants.filter((p) => p.name !== name);
  const exists = others.length !== view.participants.length;
  const me = { name, ...selection };
  return {
    ...view,
    participants: exists
      ? view.participants.map((p) => (p.name === name ? me : p))
      : [...view.participants, me],
  };
}

/**
 * Saves a participant's full selection, optimistically.
 * Saves for one outing run serially (mutation scope), so rapid clicks can't land out of order.
 */
export function useSaveResponse(id: string, name: string) {
  const queryClient = useQueryClient();
  const key = outingKey(id);

  return useMutation({
    mutationKey: responseKey(id),
    scope: { id: `response:${id}` },
    mutationFn: (selection: Selection) => api.saveResponse(id, name, selection, storage.getSecret(id, name)),
    onMutate: async (selection) => {
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData<OutingView>(key, (old) => old && withSelection(old, name, selection));
    },
    onSuccess: ({ view, issuedSecret }) => {
      if (issuedSecret) storage.setSecret(id, name, issuedSecret);
      // Only the last queued save writes the server snapshot; earlier ones would
      // briefly undo clicks that are still queued.
      if (queryClient.isMutating({ mutationKey: responseKey(id) }) <= 1) {
        queryClient.setQueryData(key, view);
      }
    },
    onError: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}
