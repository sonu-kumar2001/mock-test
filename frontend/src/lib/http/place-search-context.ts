import { createContext } from 'react'
import type { PlaceSearch } from './place-search'

export const PlaceSearchContext = createContext<PlaceSearch | null>(null)
