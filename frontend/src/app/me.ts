import { useQuery } from "@tanstack/react-query";
import { get } from "../lib/api";
import { setTeamTimeZone } from "../lib/dates";

/** The signed-in person (spec A11, U5). */
export type Me = {
  id: number;
  name: string;
  email: string;
  initials: string;
  /** The team's time zone (C23), or none when the browser shares the API's clock. */
  time_zone: string | null;
};

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const me = await get<Me>("/me");
      setTeamTimeZone(me.time_zone);
      return me;
    },
  });
}
