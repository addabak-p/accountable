// R34: a board move shows at once. The deals list is changed in the cache
// before the server answers; if the save fails, the list goes back to how it
// was and the usual error toast shows (api/queryClient.ts).
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { keys, refreshAll } from '../../api/hooks'
import type { Deal, DealMoveInput } from '../../api/types'
import { todayISO } from '../../lib/dates'
import { applyMove } from './board'

export function useBoardMove() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: DealMoveInput }) => api<Deal>(`/deals/${id}/move`, 'POST', data),
    onMutate: async ({ id, data }) => {
      // A refetch still on its way would overwrite the moved card with old data.
      await client.cancelQueries({ queryKey: keys.deals })
      const previous = client.getQueryData<Deal[]>(keys.deals)
      if (previous) client.setQueryData<Deal[]>(keys.deals, applyMove(previous, id, data, todayISO()))
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) client.setQueryData(keys.deals, context.previous)
    },
    onSettled: () => refreshAll(client),
  })
}
