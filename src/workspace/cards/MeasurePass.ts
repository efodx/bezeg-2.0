import {createContext, useContext} from 'react';

/** True inside the hidden measure layer: card bodies render there only to be measured, so nothing in them may be live. */
export const MeasurePassContext = createContext(false);
export const useIsMeasurePass = (): boolean => useContext(MeasurePassContext);

/** Whether the Odčitki "Opombe (n)" disclosure is open. The board holds it, so the hidden measure copy of the card opens with the shown
 *  one and the card is laid out at its opened height (a state local to the shown card was never seen by the measured copy: the card kept
 *  its closed height and the stack below it covered the notes). Null outside a board: the disclosure keeps its own state. */
export interface NotesDisclosure {open: boolean; setOpen: (open: boolean) => void}
export const NotesDisclosureContext = createContext<NotesDisclosure | null>(null);
export const useNotesDisclosure = (): NotesDisclosure | null => useContext(NotesDisclosureContext);
