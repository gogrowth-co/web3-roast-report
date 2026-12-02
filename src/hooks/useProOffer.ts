import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Pro Roast v1 offer (Gabriel 2026-12-02): $49 for the first 20 orders, then
// $99, 5 orders a week. The server decides the price; this only shows it.
export interface ProOffer {
  priceCents: number;
  founding: boolean;
  foundingLeft: number;
  soldOut: boolean;
  seatsLeft: number;
  reopensAt: string;
}

export const reopensText = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" }) : "next week";

export function useProOffer() {
  const q = useQuery({
    queryKey: ["pro-offer"],
    queryFn: async (): Promise<ProOffer> => {
      const { data, error } = await supabase.functions.invoke("pro-roast", { body: { action: "offer" } });
      if (error) throw error;
      return data as ProOffer;
    },
    staleTime: 60_000,
  });
  const o = q.data;
  const price = o ? `$${Math.round(o.priceCents / 100)}` : "$49";
  return {
    offer: o,
    price,
    soldOut: !!o?.soldOut,
    buttonLabel: o?.soldOut ? "Sold out this week" : `Get the Pro Roast for ${price}`,
    subline: o?.soldOut
      ? `I take 5 Pro Roasts a week. The next opening is ${reopensText(o.reopensAt)}.`
      : `Three Web3 readers, an attention map, at least 5 fixes and a 10-minute video I record over them, within 48 hours.${o?.founding ? ` Founding price: ${o.foundingLeft} of 20 left, then $99.` : ""}`,
  };
}
