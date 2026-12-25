import { createContext, useContext } from 'react';

// { openPage(name), openPerson(id) } — lets any component change the page
export const NavContext = createContext({ openPage: () => {}, openPerson: () => {} });
export const useNav = () => useContext(NavContext);
