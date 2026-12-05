/**
 * The screens' values bag (`v`, `../../app/vals/*.ts`) for the parts drawn
 * below a slot: the venue's own drawings and the page's own controls (the
 * hosts) read their behaviour and their layout from it, never a skin. A
 * show's card also gives the card's own entry (`ShowContext`), so the
 * "Remind me" host knows which show it is for, under the venue's card or a
 * skin's.
 */
import { createContext, useContext } from "react";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Values = any;

export const ValuesContext = createContext<Values>({});

export function useValues(): Values {
  return useContext(ValuesContext);
}

/** Follow a route id (`routes.ts`) with the page's own navigation. */
export function useFollow(): (to: string) => void {
  const v = useValues();
  return (to: string) => (v.goRoute as ((to: string) => void) | undefined)?.(to);
}

/** The values bag's own entry for the show a card is drawn for (its poster art, its handlers). */
export const ShowContext = createContext<Values>(null);

export function useShow(): Values {
  return useContext(ShowContext);
}

/** One of the venue's pages as the nav and the footer name it: its address and its title. */
export interface OwnPage {
  address: string;
  title: string;
}

/**
 * The venue's pages the nav and the footer name, in order: the live Landing pages (Adminium's order), then the worn
 * skin package's own at any other address. Given by the audience site below the skin's provider (`OwnPagesGiver`).
 */
export const OwnPagesContext = createContext<readonly OwnPage[]>([]);

export function useOwnPages(): readonly OwnPage[] {
  return useContext(OwnPagesContext);
}
