# Chapter 2: Displaying a Graph

## What you'll build

A Svelte app that creates a small component-dependency [graph](https://docs.yworks.com/yfileshtml/dguide/graph/) in code
and
arranges it automatically with yFiles' [
`HierarchicalLayout`](https://docs.yworks.com/yfileshtml/dguide/hierarchical_layout/).

---

## Prerequisites

Completed [Chapter 1](../01-setup/README.md). This chapter introduces two new
concepts on top of the empty canvas from chapter 1: the **`IGraph` API** and
**automatic layout**.

---

## 1. The graph model: [`IGraph`](https://docs.yworks.com/yfileshtml/api/IGraph/)

In yFiles, the graph you see on screen is backed by a **graph model** — an
in-memory data structure that holds nodes, edges, labels, and ports.
The model is accessed through the `IGraph` interface.

You get the `IGraph` from the `GraphComponent`:

```ts
const graph: IGraph = graphComponent.graph
```

`IGraph` is also a **factory** — it is the simplest way to create elements that
belong to the graph:

```ts
const node = graph.createNode() // ✅ correct
// const anotherNode = new INode() // ❌ does not exist
```

In the next chapter the [GraphBuilder](https://docs.yworks.com/yfileshtml/dguide/graph_builder/) is introduced, a more
advanced and very flexible method to create and update a graph from data.

---

## 2. Creating nodes

`graph.createNode()` returns an `INode` reference. You need to hold on to it
to connect nodes with edges later.

### Setting a default size

Instead of specifying the size on every node, set it once on the defaults
object — then all subsequently created nodes will use that size. In this Svelte
sample, it is set at the beginning of `buildGraph.ts`:

```ts
// src/buildGraph.ts
graph.nodeDefaults.size = new Size(140, 40)
```

### Adding labels

Use the **options-object overload** to add a label in the same call as node
creation:

```ts
const app = graph.createNode({ labels: ['App'] })
```

---

## 3. Creating edges

`graph.createEdge(source, target)` takes two `INode` references and creates a
directed edge between them:

```ts
graph.createEdge(app, router)
```

The edge's direction (source → target) is used by directional layout algorithms
like `HierarchicalLayout` to determine which node goes "higher" in the hierarchy.

---

## 4. Separating graph construction from the component

It is a good practice to keep graph building logic out of the Svelte component.
Create a separate `buildGraph.ts` module that takes an `IGraph` and populates it:

```ts
// src/buildGraph.ts
import { IGraph, Size } from '@yfiles/yfiles'

export function buildGraph(graph: IGraph): void {
  // Set node size once for all subsequently created nodes
  graph.nodeDefaults.size = new Size(140, 40)

  const app = graph.createNode({ labels: ['App'] })
  const router = graph.createNode({ labels: ['Router'] })
  const store = graph.createNode({ labels: ['Store'] })
  const header = graph.createNode({ labels: ['Header'] })
  const dashboard = graph.createNode({ labels: ['Dashboard'] })
  const settings = graph.createNode({ labels: ['Settings'] })
  const api = graph.createNode({ labels: ['API Client'] })

  graph.createEdge(app, router)
  graph.createEdge(app, store)
  graph.createEdge(app, header)
  graph.createEdge(router, dashboard)
  graph.createEdge(router, settings)
  graph.createEdge(store, api)
  graph.createEdge(dashboard, api)
}
```

---

## 5. Applying a layout

Nodes created with `createNode()` are initially stacked at position `(0, 0)`.
A layout algorithm computes proper positions for all nodes and routes all edges.

The _simplest_ way to run a layout and animate the elements to their proper calculated positions is:

```ts
await graphComponent.applyLayoutAnimated(new HierarchicalLayout())
```

### Why async?

Layout algorithms can be computationally expensive. Running them synchronously
would freeze the UI. `applyLayoutAnimated` returns a `Promise` that resolves
when the layout (and any animation) is complete.

---

## 6. Updating `GraphView.svelte`

Chapter 1's `GraphView` only mounted the canvas. Now it also initializes the
graph. In Svelte 5, `$effect` is the right place for one-time initialization, and `bind:this` lets you
get a reference to the DOM element you pass to `GraphComponent`.

```ts
$effect(() => {
  if (container) {
    // Initialize the GraphComponent, telling it to render inside our `container` div.
    const graphComponent = new GraphComponent(container)

    // Create our demo graph content using the yFiles IGraph API.
    buildGraph(graphComponent.graph)

    // Compute positions for all nodes/edges with a hierarchical layout.
    graphComponent.applyLayoutAnimated(new HierarchicalLayout()).catch(console.error)

    // Store the GraphComponent in the context for other components to access.
    graphContext.graphComponent = graphComponent

    return () => {
      // Discard the graph and its listeners by replacing it.
      graphComponent.graph = new Graph()
      // Detach the graphComponent from the DOM.
      graphComponent.cleanUp()
      // Clear the context when the component is destroyed.
      graphContext.graphComponent = null
    }
  }
})
```

---

## 7. `App.svelte` — unchanged

`App.svelte` is identical to chapter 1. The graph initialization is entirely
inside `GraphView`, so `App` does not need to change.

---

## Key concepts

| Concept                      | Summary                                                     |
| ---------------------------- | ----------------------------------------------------------- |
| `graphComponent.graph`       | The `IGraph` instance — the graph model.                    |
| `graph.createNode()`         | Creates a node. Returns `INode`.                            |
| `graph.createEdge(src, tgt)` | Creates a directed edge. Returns `IEdge`.                   |
| `graph.nodeDefaults.size`    | Default size applied to all new nodes. Set in `buildGraph`. |
| `applyLayoutAnimated`        | Simplest way to run a layout and animate it.                |
| `LayoutExecutor`             | Runs a layout algorithm and optionally animates it.         |
| `HierarchicalLayout`         | Arranges nodes in layers along edge direction.              |

---

## Next chapter

[Chapter 3: Loading Data with GraphBuilder →](../03-graph-builder/README.md)

Hard-coding nodes and edges works for toy examples, but real applications load
data from an API or a JSON file. In the next chapter we'll use `GraphBuilder`
to bind a JSON dataset to the graph declaratively, and update the graph
automatically when the data changes.
