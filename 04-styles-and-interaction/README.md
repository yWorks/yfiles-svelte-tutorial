# Chapter 4: Styles and Interaction

## What you'll build

The same microservices graph as chapter 3, now with data‑driven visual styles
and interactive click feedback:

- Each node category gets a distinct shape and color
- Edges get a clean arrow style with rounded bends
- Node labels are rendered in white text
- Clicking a node or edge shows an overlay panel with item details
- A toolbar provides zoom controls via Svelte context (no prop‑drilling)

| Node type  | Shape           | Color           |
| ---------- | --------------- | ---------------- |
| `client`   | rectangle       | blue `#3d72c8`   |
| `gateway`  | round-rectangle | amber `#e08c00`  |
| `service`  | round-rectangle | teal `#0f9c99`   |
| `database` | hexagon         | purple `#6a3fb5` |

---

## Prerequisites

Completed [Chapter 3](../03-graph-builder/README.md). This chapter builds
on the data binding from chapters 1–3. New concepts are yFiles style APIs,
a small Svelte context for the shared `GraphComponent`, toolbar commands,
and bridging yFiles events into Svelte state.

---

## 1. Extending the data model

The first step is to add a `type` discriminator to `NodeData`:

```ts
// src/types.ts
export type NodeType = 'client' | 'gateway' | 'service' | 'database'

export interface NodeData {
  id: number
  name: string
  type: NodeType // ← new
}
```

And add the field to every node in the data file:

```json
[
  {
    "id": 1,
    "name": "Client",
    "type": "client"
  },
  { "id": 2, "name": "API Gateway", "type": "gateway" },
  {
    "id": 3,
    "name": "Auth Service",
    "type": "service"
  }
]
```

### TypeScript caveat: JSON imports are widened

TypeScript infers the `type` field of a JSON import as `string`, not
`NodeType`. To keep the type system sound, cast the import when using it
as typed data:

```ts
import rawData from './graph-data.json'
import type { GraphData } from './types.ts'

const initialData = rawData as GraphData
```

---

## 2. Style factories — `styles.ts`

All style creation is extracted into a single module. This keeps styling
logic separate from component and hook code.

### Node styles — one factory per type

```ts
// src/styles.ts
import { ShapeNodeStyle } from '@yfiles/yfiles'
import type { NodeType } from './graph-data'

const NODE_STYLES: Record<NodeType, () => ShapeNodeStyle> = {
  client: () =>
    new ShapeNodeStyle({ shape: 'rectangle', fill: '#3d72c8', stroke: '1.5px #2855a0' }),
  gateway: () =>
    new ShapeNodeStyle({ shape: 'round-rectangle', fill: '#e08c00', stroke: '1.5px #b06c00' }),
  service: () =>
    new ShapeNodeStyle({ shape: 'round-rectangle', fill: '#0f9c99', stroke: '1.5px #0b7370' }),
  database: () =>
    new ShapeNodeStyle({ shape: 'hexagon', fill: '#6a3fb5', stroke: '1.5px #4d2d8a' }),
}

export function getNodeStyle(type: NodeType): ShapeNodeStyle {
  return NODE_STYLES[type]()
}
```

Each entry in `NODE_STYLES` is a **factory function** (a `() => …` arrow),
not a pre-built instance. `getNodeStyle()` calls the factory every time,
returning a _new_ `ShapeNodeStyle` object on each invocation.

**Why is this important?** yFiles treats style objects as potentially mutable.
If two nodes share the same style instance and you later modify one node's
appearance, both nodes change. Returning a fresh instance per node keeps
styles isolated.

### `ShapeNodeStyle` shapes

The `shape` property accepts a string literal. Common values include:

| Value               | Shape                          |
| ------------------- | ------------------------------ |
| `'rectangle'`       | Sharp-cornered rectangle       |
| `'round-rectangle'` | Rectangle with rounded corners |
| `'ellipse'`         | Oval / circle                  |
| `'hexagon'`         | Six-sided polygon              |
| `'diamond'`         | Rotated square                 |

### Edge style

```ts
export function createDefaultEdgeStyle(): PolylineEdgeStyle {
  return new PolylineEdgeStyle({
    stroke: '2px #888888',
    targetArrow: new Arrow({ type: 'triangle', fill: '#888888' }),
    smoothingLength: 20,
  })
}
```

`PolylineEdgeStyle` draws edges as straight or bent lines. The options:

- `stroke` — a CSS-like string: `'<width> <color>'`
- `targetArrow` — an `Arrow` instance placed at the edge's target end.
  `type: 'triangle'` renders a filled arrowhead; `fill` sets its color.
- `smoothingLength` — rounds the corners where edge segments bend.

### Label style

```ts
export function createDefaultLabelStyle(): LabelStyle {
  return new LabelStyle({ textFill: '#ffffff' })
}
```

`textFill` sets the text color — here white, to contrast with colored nodes.

---

## 3. Updating `GraphView`

Set the default edge and label styles, install a viewer input mode, and clear
the current item when the user clicks the empty canvas:

```svelte
<!-- src/GraphView.svelte (excerpt) -->
<script lang="ts">
  import { GraphComponent, GraphViewerInputMode, Size } from '@yfiles/yfiles'
  import { createDefaultEdgeStyle, createDefaultLabelStyle } from './styles'

  let container: HTMLDivElement | undefined = $state()

  $effect(() => {
    if (container) {
      const graphComponent = new GraphComponent(container)
      graphComponent.graph.nodeDefaults.size = new Size(140, 40)

      graphComponent.graph.edgeDefaults.style = createDefaultEdgeStyle()
      graphComponent.graph.nodeDefaults.labels.style = createDefaultLabelStyle()

      // GraphViewerInputMode enables panning, zooming, and item selection,
      // but prevents users from creating or editing graph elements.
      const inputMode = new GraphViewerInputMode({
        focusableItems: GraphItemTypes.NODE | GraphItemTypes.EDGE,
      })
      // Clear the current selection when the canvas is clicked.
      const handleCanvasClicked = () => {
        graphComponent.currentItem = null
      }
      inputMode.addEventListener('canvas-clicked', handleCanvasClicked)
      graphComponent.inputMode = inputMode

      return () => {
        inputMode.removeEventListener('canvas-clicked', handleCanvasClicked)
        graphComponent.cleanUp()
      }
    }
  })
</script>
```

`graph.edgeDefaults.style` is the style used for every new edge unless
overridden. `graph.nodeDefaults.labels.style` applies to every new label on
a node. Node body styles are **not** set as a default here because each node
needs a different style based on its `type` — that is handled by `styleProvider`
in the next step.

---

## 4. Data‑driven node styles — `styleProvider`

In `buildGraph.ts`, return a style based on each node’s `type`:

```ts
// src/buildGraph.ts (excerpt)
nodesSource.nodeCreator.styleProvider = (item) => getNodeStyle(item.type)
```

`styleProvider` is a function called by `GraphBuilder`:

- **on creation** — when a new node is added to the graph
- **on update** — when `updateGraph()` is called and the item's data has changed

It receives the raw data item (`NodeData`) and returns a `ShapeNodeStyle`
instance. Because `getNodeStyle` returns a new instance each time, every
node gets its own style object — changes to one node's style never leak to
another.

---

## 5. Storing data on items — `tagProvider`

Before we can read data from a clicked item, the data must be _on_ the item.
The `tagProvider` stores the full source data object on each node and edge's
`tag` property:

```ts
// src/buildGraph.ts (excerpt)
nodesSource.nodeCreator.tagProvider = (item) => item
edgesSource.edgeCreator.tagProvider = (item) => item
```

`tagProvider` is called once per item when the graph is built (and again on
`updateGraph()` if the item's data changed). Setting it to `(item) => item`
stores the entire data object, making every field accessible from `node.tag`
and `edge.tag` later.

---

## 6. `Toolbar` — context in action

`Toolbar.svelte` accesses the shared `GraphComponent` from Svelte context and executes built‑in yFiles commands — no
prop needed, no component hierarchy to thread through:

```svelte
<!-- src/Toolbar.svelte (excerpt) -->
<script lang="ts">
  import { Command } from '@yfiles/yfiles'
  import { useGraphComponentContext } from './graph-context'
  const graphContext = useGraphComponentContext()
  const exec = (cmd: Command, param?: unknown) =>
    graphContext.graphComponent?.executeCommand(cmd, param as any)
</script>

<div class="toolbar">
  <button onclick={() => exec(Command.INCREASE_ZOOM)}>Zoom In</button>
  <button onclick={() => exec(Command.DECREASE_ZOOM)}>Zoom Out</button>
  <button onclick={() => exec(Command.ZOOM, 1)}>100%</button>
  <button onclick={async () => graphContext.graphComponent?.fitGraphBounds({ animated: true })}
    >Fit</button
  >
</div>
```

`Command.INCREASE_ZOOM` / `DECREASE_ZOOM` / `ZOOM` are built-in yFiles
commands executed by `graphComponent.executeCommand()`. `fitGraphBounds()`
pans and zooms the viewport to make all graph content visible.

- The shared instance is provided once at the app root:

```ts
// src/App.svelte (excerpt)
import { provideGraphComponent } from './graph-context'

const graphContext = $state({ graphComponent: null })
provideGraphComponent(graphContext)
```

- And updated from `GraphView` when the component is created:

```ts
// src/GraphView.svelte (excerpt)
const graphContext = useGraphComponentContext()
graphContext.graphComponent = graphComponent
```

---

## 7. Click feedback — current item + `InfoPanel`

### `useCurrentItem` — bridging a yFiles event to Svelte state

`GraphComponent.currentItem` holds the last item the user clicked. yFiles
fires a `'current-item-changed'` event whenever it changes.
`currentItem` mirrors `GraphComponent.currentItem` into Svelte state and render an overlay
with details read from `tag`.

### Listen for changes and mirror to state

```ts
// src/GraphView.svelte (excerpt)
let currentItem: IModelItem | null = $state(null)

$effect(() => {
  if (container) {
    const graphComponent = new GraphComponent(container)

    // Listen for current-item changes and mirror into Svelte state.
    const onCurrentItemChanged = () => {
      currentItem = graphComponent.currentItem
    }
    graphComponent.addEventListener('current-item-changed', onCurrentItemChanged)

    return () => {
      graphComponent.removeEventListener('current-item-changed', onCurrentItemChanged)
      graphComponent.cleanUp()
    }
  }
})
```

### `InfoPanel` — reading the tag

`InfoPanel` receives the `IModelItem | null` and renders the overlay. It uses
`instanceof` checks (yFiles interfaces support `instanceof`) to distinguish
nodes from edges, then reads the tag:

```svelte
<!-- src/InfoPanel.svelte (excerpt) -->
<script lang="ts">
  import { IEdge, IModelItem, INode } from '@yfiles/yfiles'
  import type { NodeData } from './types'

  // The current graph item clicked by the user (or null).
  let { currentItem }: { currentItem: IModelItem | null } = $props()

  // Derived state for the panel content.
  let nodeData = $derived(currentItem instanceof INode ? (currentItem.tag as NodeData) : null)
  let edgeSourceName = $derived(
    currentItem instanceof IEdge ? (currentItem.sourceNode.tag as NodeData).name : '',
  )
  let edgeTargetName = $derived(
    currentItem instanceof IEdge ? (currentItem.targetNode.tag as NodeData).name : '',
  )
</script>

{#if currentItem}
  <div class="panel">
    {#if nodeData}
      <div class="muted">Node</div>
      <h4 class="title">You clicked on '{nodeData.name}'</h4>
      <div>Type: <code>{nodeData.type}</code></div>
    {:else if edgeSourceName}
      <div class="muted">Edge</div>
      <h4 class="title">Connection</h4>
      <div>Between '{edgeSourceName}' and '{edgeTargetName}'</div>
    {:else}
      <div class="muted">Other item</div>
    {/if}
  </div>
{/if}
```

---

## 8. What changed vs chapter 3

| File               | Change                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `types.ts`         | Added `NodeType`, added `type` to `NodeData`                                                                                           |
| `graph-data.json`  | Added `"type"` field to each node                                                                                                      |
| `buildGraph.ts`    | Added `tagProvider` on node and edge creators; added node `styleProvider`                                                              |
| `GraphView.svelte` | Sets edge + label defaults; installs viewer input mode; clears `currentItem`; mirrors `'current-item-changed'`; updates shared context |
| `InfoPanel.svelte` | New — click feedback overlay reading `tag`                                                                                             |
| `Toolbar.svelte`   | New — zoom controls using context                                                                                                      |
---

## Key concepts

| Concept                                 | Summary                                                                                                           |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `ShapeNodeStyle`                        | Renders a node as a filled shape with a stroke border.                                                            |
| `PolylineEdgeStyle`                     | Renders an edge as a polyline with optional arrowheads.                                                           |
| `LabelStyle`                            | Controls text rendering for node and edge labels.                                                                 |
| `Arrow`                                 | An arrowhead placed at either end of an edge.                                                                     |
| `graph.edgeDefaults.style`              | Default style applied to all newly created edges.                                                                 |
| `graph.nodeDefaults.labels.style`       | Default style applied to all newly created node labels.                                                           |
| `nodeCreator.styleProvider`             | Per‑item style factory called by `GraphBuilder` on create and update.                                             |
| `nodeCreator.tagProvider`               | Stores the source data object on a node’s `tag` for later retrieval.                                              |
| `Command`                               | Built‑in yFiles commands for zoom, fit, select‑all, etc.                                                          |
| `fitGraphBounds()`                      | Animates the viewport to show all graph content.                                                                  |
| `graphComponent.currentItem`            | The item the user last clicked (`IModelItem                                                            \| null`). |
| `'current-item-changed'` event          | Fires when the user clicks a different graph element. Mirror into Svelte state with an event listener.            |
| `'canvas-clicked'` event                | Fires on `GraphViewerInputMode` when the user clicks empty canvas. Use to clear `currentItem`.                    |
| `instanceof INode` / `instanceof IEdge` | yFiles interfaces support `instanceof` for runtime type narrowing.                                                |

---

## Next chapter

[Chapter 5: Layout in a Web Worker →](../05-layout-worker/README.md)

Hierarchical layout works well for small graphs, but running it on the main
thread blocks the UI during computation. The next chapter moves layout
execution into a web worker so the app stays responsive with large datasets.
