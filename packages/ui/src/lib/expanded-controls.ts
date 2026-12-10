import { createContext, useContext } from 'react'

export const ExpandedControls = createContext(false)

export const useExpandedControls = () => useContext(ExpandedControls)
