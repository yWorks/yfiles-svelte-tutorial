# Chapter 5: Layout in a Web Worker (Svelte)

## What you'll build

The same styled microservices graph as chapter 4, but with the layout
algorithm running in a **dedicated web worker** instead of the main
thread. The graph behavior is identical — what changes is where the
computation happens.

---

## Prerequisites

Completed [Chapter 4](../04-styles-and-interaction/README.md). This chapter is a small,
targeted modification to `buildGraph.ts`. Everything else — styles,
Svelte context setup, `App.svelte`, `Toolbar.svelte`, and `GraphView.svelte` —
stays the same.

---

## 1. Why move layout to a worker?

Layout algorithms walk every node and edge, solve geometric constraints, and
can take tens or hundreds of milliseconds on large graphs. Running this work
on the main thread blocks rendering and makes the UI feel sluggish.

Web workers run in a separate thread. Moving layout there gives two concrete
benefits:

1. **Main thread stays free** — Svelte can update the DOM, animations can play, and
   the user can pan/zoom while the layout runs.
2. **Parallelism** — on multi-core hardware the layout genuinely executes
   concurrently with the UI thread.

yFiles provides a purpose-built pair of classes for this pattern:
`LayoutExecutorAsync` (main thread) and `LayoutExecutorAsyncWorker` (worker
thread). They handle serializing the graph, transferring it across the thread
boundary, running the algorithm, and animating the result — with no manual
`postMessage` wiring required.

---

## 2. The worker file — `layout.worker.ts`

The worker is a regular TypeScript module. It must:

1. Register the yFiles license (workers have their own isolated context).
2. Call `LayoutExecutorAsyncWorker.initializeWebWorker()` with a callback
   that creates and applies the layout algorithm.

```ts
// src/layout.worker.ts
// Web Worker for running yFiles layout off the main thread.
import { HierarchicalLayout, LayoutExecutorAsyncWorker, License } from '@yfiles/yfiles'
import licenseData from './license.json'

// Workers don't share globals with the main thread, so set the license here, too.
License.value = licenseData as any

LayoutExecutorAsyncWorker.initializeWebWorker((graph) => {
  const layout = new HierarchicalLayout()
  layout.applyLayout(graph)
})
```

### `initializeWebWorker(callback)`

This static method sets up the worker's message listener. When the main
thread sends a layout request, the worker:

1. Deserializes the graph data into a `LayoutGraph`.
2. Passes that graph to your callback.
3. Your callback creates and runs the layout algorithm (`layout.applyLayout(graph)`).
4. The worker serializes the resulting positions and sends them back to
   the main thread.

The callback receives a `LayoutGraph` — a lightweight geometric graph used
only by layout algorithms. The optional second argument is a `LayoutDescriptor`
that can carry algorithm configuration from the main thread, but for a single
fixed algorithm it is simpler to hardcode the choice in the worker.

### The license in the worker

Workers run in a completely separate JavaScript realm — they share no globals,
no module cache, and no yFiles state with the main thread. This means
`License.value` must be set independently in the worker file. Importing the
same `license.json` is fine; Vite bundles it into the worker chunk.

---

## 3. Updating the graph builder — `buildGraph.ts`

The changes from chapter 5 are confined to the graph-building module:

1. Replace `GraphComponent.applyLayoutAnimated` on the main thread with `LayoutExecutorAsync`.
2. Create the worker once.
3. Create the `LayoutExecutorAsync` **once** and reuse it for every layout run.

```ts
// src/buildGraph.ts (chapter 5 changes shown)
import { GraphBuilder, GraphComponent, LayoutExecutorAsync } from '@yfiles/yfiles'
import type { EdgeData, GraphData, NodeData } from './types'
import { getNodeStyle } from './styles'

export function initializeGraphBuilder(
  graphComponent: GraphComponent,
): (data: GraphData) => Promise<void> {
  // Create a GraphBuilder that maps our plain data objects to graph elements.
  const builder = new GraphBuilder(graphComponent.graph)

  const nodesSource = builder.createNodesSource<NodeData>({
    data: [] as NodeData[],
    id: (item) => item.id,
  })
  nodesSource.nodeCreator.createLabelBinding((item) => item.name)
  nodesSource.nodeCreator.tagProvider = (item) => item
  nodesSource.nodeCreator.styleProvider = (item) => getNodeStyle(item.type)

  const edgesSource = builder.createEdgesSource<EdgeData>({
    data: [] as EdgeData[],
    sourceId: (item) => item.fromNode,
    targetId: (item) => item.toNode,
  })
  edgesSource.edgeCreator.tagProvider = (item) => item

  // Create the dedicated layout worker once. Vite bundles this file as a separate entry.
  // NOTE: We intentionally do not terminate the worker in development since Svelte's
  // dev mode may remount components and we keep this closure alive.
  const worker = new Worker(new URL('./layout.worker.ts', import.meta.url), { type: 'module' })

  // Create the executor once and reuse it
  // IMPORTANT: createWebWorkerMessageHandler registers a message listener on the Worker.
  // Creating a new LayoutExecutorAsync on every layout call would register multiple
  // competing listeners on the same worker — responses could be routed to the wrong
  // executor and layouts would hang.
  const executor = new LayoutExecutorAsync({
    messageHandler: LayoutExecutorAsync.createWebWorkerMessageHandler(worker),
    graphComponent,
    animationDuration: '0.5s',
    animateViewport: true,
  })

  return async function updateGraph(data: GraphData): Promise<void> {
    builder.setData(nodesSource, data.nodesSource)
    builder.setData(edgesSource, data.edgesSource)
    builder.updateGraph()

    await executor.start() // reuse the stable executor — no new instance
  }
}
```

### `LayoutExecutorAsync.createWebWorkerMessageHandler(worker)`

This static method creates a message handler function that routes messages
between `LayoutExecutorAsync` and the `Worker` instance. It abstracts the
raw `postMessage` / `onmessage` wiring into a single call.

```
main thread                            worker thread
─────────────────────────────────────────────────────
LayoutExecutorAsync (reused)           LayoutExecutorAsyncWorker
  .start()                                .initializeWebWorker(callback)
     │                                          │
     │── serialized graph ──── postMessage ──►  │
     │                                          │ callback(graph)
     │                                          │ layout.applyLayout(graph)
     │◄── serialized result ── postMessage ──   │
     │                                          │
  animate transition
```

### Worker URL — `new URL('./layout.worker.ts', import.meta.url)`

The `new URL(…, import.meta.url)` pattern is Vite's (and the browser spec's)
way to reference a file for use as a worker. Vite detects this pattern and:

- Bundles `layout.worker.ts` as a **separate entry point**.
- Emits it as its own JavaScript file in the build output.
- Replaces the `new URL(…)` expression with the correct production URL.

The `{ type: 'module' }` option makes the worker a module worker, enabling
ES module syntax (`import`/`export`) inside the worker file.

### Why create the worker/executor once

The worker and executor should be created exactly once — creating new instances
on every update would be expensive and would leave orphaned listeners. In this
Svelte sample, they live in the closure of `initializeGraphBuilder`, so they are
instantiated a single time when the graph is first built and then reused for
all subsequent updates.

### Worker cleanup and Svelte dev mode

You might expect to terminate the worker when components unmount. In production
that would work — but during development, Svelte tooling may remount components
while closures (like the one created by `initializeGraphBuilder`) remain alive.
Terminating the worker during these dev-only remount cycles can leave you with a
stale `Worker` reference; subsequent `executor.start()` calls would post to a
terminated worker that never responds — layouts would hang indefinitely.

The fix here is the same idea as in other frameworks: omit the cleanup in dev.
The worker thread is garbage-collected when the page unloads.

---

## 4. What changed vs chapter 4

| File                   | Change                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/layout.worker.ts` | New file — license + `LayoutExecutorAsyncWorker.initializeWebWorker()`                                                                      |
| `src/buildGraph.ts`    | Replaced main-thread `applyLayoutAnimated` + `HierarchicalLayout` with `LayoutExecutorAsync`; create and reuse a single worker and executor |
| Everything else        | Unchanged                                                                                                                                   |

`HierarchicalLayout` is no longer imported on the main thread — it lives
entirely in the worker. The main thread creates the executor once and calls
`executor.start()` on each data change.

---

## Key concepts

| Concept                                 | Summary                                                                                                                                                          |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LayoutExecutorAsync`                   | Main-thread class that serializes the graph, sends it to the worker, waits for results, and animates the transition.                                             |
| `LayoutExecutorAsyncWorker`             | Worker-thread class that receives the serialized graph, calls your layout callback, and returns the result.                                                      |
| `initializeWebWorker(callback)`         | Sets up the worker's message listener. Your callback receives a `LayoutGraph` and applies the algorithm.                                                         |
| `createWebWorkerMessageHandler(worker)` | Creates the message handler connecting the main-thread executor to the worker instance. Call this once per worker — multiple calls register competing listeners. |
| `new URL(…, import.meta.url)`           | Vite-compatible way to reference a worker file; enables correct bundling and URL resolution.                                                                     |
| `{ type: 'module' }`                    | Enables ES module syntax inside the worker. Required when using `import` statements.                                                                             |
| Worker cleanup                          | Workers are cleaned up when the page unloads. Do not terminate in dev-remount scenarios or you may keep a dead reference alive.                                  |
