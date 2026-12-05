import { createContext } from 'react';

/** The app shell owns navigation back; standalone pages keep their own control. */
export const AppBackContext = createContext(false);