import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { getParticipant, getStandings } from "./standings.functions";

export const standingsQuery = queryOptions({
  queryKey: ["standings"],
  queryFn: () => getStandings(),
  staleTime: 30_000,
});

export const participantQuery = (handle: string) =>
  queryOptions({
    queryKey: ["participant", handle.toLowerCase()],
    queryFn: async () => {
      const participant = await getParticipant({ data: { handle } });
      if (!participant) throw notFound();
      return participant;
    },
    staleTime: 30_000,
  });
