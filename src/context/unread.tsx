import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

type UnreadCtx = {
  unreadMessages: number;
  setUnreadMessages: (n: number) => void;
};

const Ctx = createContext<UnreadCtx>({ unreadMessages: 0, setUnreadMessages: () => {} });

export function UnreadProvider({ children }: { children: ReactNode }) {
  const [unreadMessages, setUnreadMessages] = useState(0);
  return <Ctx.Provider value={{ unreadMessages, setUnreadMessages }}>{children}</Ctx.Provider>;
}

export function useUnread() { return useContext(Ctx); }
