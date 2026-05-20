### Chapter 3: Loading Data with GraphBuilder (Svelte)

### What you'll build

A graph that loads its structure from plain data and updates live when Svelte state changes. Two buttons demonstrate the
update cycle:

- Add Service — appends a new node to the data; the graph updates with an animated layout transition
- Reset — restores the original dataset

```
           ┌────────┐
           │ Client │
           └───┬────┘
               ▼
   ┌────────────────────────┐
   │       API Gateway      │
   └──┬────────┬─────────┬──┘
      ▼        ▼         ▼
  ┌──────┐ ┌──────┐ ┌─────────┐
  │ Auth │ │ User │ │ Product │  ← click "Add Service" to add more
  └──┬───┘ └──┬───┘ └────┬────┘
     └────────┴─┬────────┘
                ▼
          ┌──────────┐
          │ Database │
          └──────────┘
```

---

### Prerequisites

Completed [Chapter 2](../02-first-graph/README.md). This chapter replaces the manual `IGraph` calls from chapter 2 with
`GraphBuilder` —
a declarative binding layer between your application data and the graph.

---

### 1. Why GraphBuilder?

In chapter 2 we called `graph.createNode()` and `graph.createEdge()` directly. That is fine for a static, hard‑coded
graph, but real applications load data from an API or a file, and that data changes over time.

`GraphBuilder` solves two problems:

1. **Mapping**: it knows how to turn an array of plain objects into graph elements, using a field you specify as the
   stable
   identity key.
2. **Incremental updates**: when the data changes, `builder.updateGraph()` reconciles the graph with the new data —
   reusing
   existing nodes and edges where possible instead of rebuilding from scratch. This preserves custom state (positions,
   tags, styles) on unchanged items.

---

### 2. The data shape

`GraphBuilder` expects separate arrays for nodes and edges. For this chapter the data looks like this:

```json
{
  "nodesSource": [
    {
      "id": 1,
      "name": "Client"
    },
    {
      "id": 2,
      "name": "API Gateway"
    }
  ],
  "edgesSource": [
    {
      "fromNode": 1,
      "toNode": 2
    }
  ]
}
```

- The `id` field is used as the stable identity key.
- The `fromNode`/`toNode` fields reference node IDs, not array indices — the builder resolves them.

---

### 3. Setting up the GraphBuilder

Create a `GraphBuilder` that operates on the `graph` from a `GraphComponent`. Then register node and edge sources —
these describe how to read your data:

```ts
// src/buildGraph.ts
export function initializeGraphBuilder(
  graphComponent: GraphComponent,
): (data: GraphData) => Promise<void> {
  // Create a GraphBuilder that maps our plain data objects to graph elements.
  const builder = new GraphBuilder(graphComponent.graph)

  // Register the node source: which array and how to get a stable ID.
  const nodesSource = builder.createNodesSource<NodeData>({
    data: [] as NodeData[],
    id: (item) => item.id,
  })

  // Bind the node's visible label text to the 'name' field.
  nodesSource.nodeCreator.createLabelBinding((item) => item.name)

  // Register the edge source: which array and how to resolve endpoint IDs.
  const edgesSource = builder.createEdgesSource<EdgeData>({
    data: [] as EdgeData[],
    sourceId: (item) => item.fromNode,
    targetId: (item) => item.toNode,
  })

  async function updateGraph(data: GraphData): Promise<void> {
    builder.setData(nodesSource, data.nodesSource)
    builder.setData(edgesSource, data.edgesSource)
    builder.updateGraph()
    await graphComponent.applyLayoutAnimated(new HierarchicalLayout())
  }

  return updateGraph
}
```

#### Why start with empty arrays?

We pass `[]` here so we can always use the same `setData()` + `updateGraph()` path — whether it is the first render or a
later update. If you pass the real data to `createNodesSource`, you would call `buildGraph()` on the first render and
`updateGraph()` on subsequent ones. Starting empty keeps the flow uniform.

---

### 4. The build / update cycle

Once the sources are registered, populating or updating the graph is a two-step call:

```ts
// Replace the data on each source …
builder.setData(nodesSource, graphData.nodesSource)
builder.setData(edgesSource, graphData.edgesSource)

// … then reconcile the graph with the new data.
builder.updateGraph()
```

- **First call** (empty graph): `updateGraph()` acts like `buildGraph()` — it creates all nodes and edges from the
  provided
  data.
- **Subsequent calls**: `updateGraph()` performs a diff against what is already in the graph. Nodes and edges whose IDs
  are
  still present in the data are reused; new IDs cause new elements to be created; missing IDs cause removal.

---

### 5. Wiring it into Svelte components

In Svelte 5, we initialize the graph once when the container is ready and keep the graph in sync using an `$effect` that
runs whenever its referenced values change.

`src/GraphView.svelte`:

```svelte
<script lang="ts">
  import { Graph, GraphComponent, Size } from '@yfiles/yfiles'
  import type { GraphData } from './types'
  import { initializeGraphBuilder } from './buildGraph'

  // Prop: the plain data used to (re)build the graph.
  let { graphData }: { graphData: GraphData } = $props()

  let container: HTMLDivElement | undefined = $state()

  // The GraphBuilder instance and its sources are created once and then reused.
  let updateGraph: ((data: GraphData) => Promise<void>) | undefined = $state()

  $effect(() => {
    if (container) {
      const graphComponent = new GraphComponent(container)
      graphComponent.graph.nodeDefaults.size = new Size(140, 40)

      // Create the GraphBuilder and save its update function for later.
      updateGraph = initializeGraphBuilder(graphComponent)

      graphContext.graphComponent = graphComponent

      return () => {
        graphComponent.graph = new Graph()
        graphComponent.cleanUp()
        graphContext.graphComponent = null
      }
    }
  })

  // Reactive: keep the graph in sync with the latest data once initialized.
  $effect(() => {
    if (updateGraph && graphData) {
      updateGraph(graphData).catch(console.error)
    }
  })
</script>

<div bind:this={container} style="width: 100%; height: 100%;"></div>
```

Key points:

- `$effect` handles both initialization (when `container` is set) and cleanup.
- A second `$effect` re-runs when `graphData` or `updateGraph` changes, calling `updateGraph`.

---

### 6. Svelte integration: state in `App`, graph sync in `GraphView`

`graphData` is reactive Svelte state in the parent component. Reassigning a new object triggers the `$effect` in
`GraphView` automatically.

```svelte
<!-- src/App.svelte -->
<script lang="ts">
  import GraphView from './GraphView.svelte'
  import type { GraphData } from './types'
  import initialData from 'graph-data.json'
  import licenseData from './license.json'
  import { License } from '@yfiles/yfiles'

  // Load the yFiles license before using any yFiles API.
  License.value = licenseData as any

  // Provide a single, shared GraphComponent instance to all descendant components
  // We use $state to make the context reactive.
  const graphContext = $state({ graphComponent: null })
  provideGraphComponent(graphContext)

  // Keep the tutorial state as reactive Svelte variables.
  let graphData: GraphData = $state(initialData)

  function addService() {
    const ids = graphData.nodesSource.map((n) => n.id)
    const newId = (ids.length ? Math.max(...ids) : 0) + 1
    const newNode = { id: newId, name: `Service ${newId}` }

    graphData = {
      nodesSource: [...graphData.nodesSource, newNode],
      edgesSource: [
        ...graphData.edgesSource,
        { fromNode: 2, toNode: newId },
        { fromNode: newId, toNode: 6 },
      ],
    }
  }

  function reset() {
    graphData = initialData
  }
</script>

<main style="height: 100vh; display: flex; flex-direction: column;">
  <div style="padding: 8px; display: flex; gap: 8px; align-items: center;">
    <button onclick={addService}>Add Service</button>
    <button onclick={reset}>Reset</button>
  </div>
  <div style="flex: 1; min-height: 0;">
    <GraphView {graphData} />
  </div>
</main>
```

Notes:

- Reassigning `graphData = { ... }` ensures the `$effect` in `GraphView` runs.
- The graph update, including the animated layout, follows automatically.

---

### Note on layout frequency

This chapter re-runs `HierarchicalLayout` after every `updateGraph()`. For large graphs or rapid updates, you would
instead use yFiles' incremental layout mode, which only repositions the elements that changed. For the tutorial's small
graphs, a full re-layout is fine and visually demonstrates the update cycle clearly.

---

### Key concepts

| Concept                                 | Summary                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------ |
| `GraphBuilder`                          | Declarative bridge between data arrays and the graph model.              |
| `createNodesSource(data, idProvider)`   | Registers a nodes data array and its ID accessor.                        |
| `createEdgesSource(data, srcId, tgtId)` | Registers an edges data array and its endpoint accessors.                |
| `createLabelBinding(fn)`                | Maps a data field to a node/edge label.                                  |
| `setData(source, newArray)`             | Replaces the data on a registered source before an update.               |
| `updateGraph()`                         | Reconciles the graph with the current data. Incremental on repeat calls. |
| `initializeGraphBuilder`                | Encapsulates the data-sync logic; keeps `GraphView` clean.               |
| Svelte `$effect`                        | Triggers graph sync when `graphData` changes.                            |
| `bind:this`                             | Gives a reference to a DOM element to pass into `GraphComponent`.        |

---

### Next chapter

[Chapter 4: Styles and Interaction →](../04-styles-and-interaction/README.md)

The graph has been plain grey boxes so far. In the next chapter we'll use
`ShapeNodeStyle` and `PolylineEdgeStyle` to give nodes and edges distinct
visual identities, bind style properties to data fields, and add click
feedback with an overlay panel.
