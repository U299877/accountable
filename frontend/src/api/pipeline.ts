import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { toast } from 'sonner';
import { type Board, type Move, moveCard } from '../lib/board';
import { get, send } from './client';

const PIPELINE = ['pipeline'];
/** Lets a refresh wait until every move is saved: see queryClient.ts. */
export const MOVES = ['move a card'];

export const usePipeline = () => useQuery({ queryKey: PIPELINE, queryFn: () => get<Board>('/pipeline') });

/**
 * Moves a card at once, and saves it afterwards (P5). If it can't be saved, the card goes back
 * and the app says why (P6). Moves are saved one at a time, in order, because each one can
 * depend on where the last one put a card.
 */
export function useMoveCard(): (move: Move) => void {
  const queryClient = useQueryClient();
  // The board as it's saved, and the moves made since. The screen shows both together.
  const saved = useRef<Board>(undefined);
  const waiting = useRef<Move[]>([]);

  const show = () =>
    queryClient.setQueryData(PIPELINE, saved.current && waiting.current.reduce(moveCard, saved.current));

  function finish(move: Move, worked: boolean) {
    waiting.current = waiting.current.filter((other) => other !== move);
    if (worked && saved.current) saved.current = moveCard(saved.current, move);
    show();
  }

  const { mutate } = useMutation({
    mutationKey: MOVES,
    scope: { id: 'moves' },
    mutationFn: ({ id, ...to }: Move) => send('POST', `/deals/${id}/move`, to),
    onSuccess: (_deal, move) => finish(move, true),
    onError: (error, move) => {
      finish(move, false);
      toast(`The deal wasn't moved. ${error.message}`, { duration: 8000 });
    },
  });

  return (move) => {
    // An answer already on its way would show the board without this move
    void queryClient.cancelQueries({ queryKey: PIPELINE });
    if (waiting.current.length === 0) saved.current = queryClient.getQueryData<Board>(PIPELINE);
    waiting.current = [...waiting.current, move];
    show();
    mutate(move);
  };
}
