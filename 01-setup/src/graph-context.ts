import { createContext } from 'svelte'
import type { GraphComponent } from '@yfiles/yfiles'

/**
 * A tiny, typed Svelte context that holds a yFiles GraphComponent instance.
 */
type GraphContext = { graphComponent: GraphComponent | null }

export const [useGraphComponentContext, provideGraphComponent] = createContext<GraphContext>()
