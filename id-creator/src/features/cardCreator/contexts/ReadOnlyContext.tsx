import { ReactNode, createContext, useContext } from "react";

const ReadOnlyContext = createContext(false)

export const ReadOnlyProvider = ReadOnlyContext.Provider

export const useReadOnly = (): boolean => useContext(ReadOnlyContext)

export function EditOnly({ children }: { children: ReactNode }): ReactNode {
    return useReadOnly() ? null : children
}
