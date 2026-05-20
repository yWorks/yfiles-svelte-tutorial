# Chapter 1: Setting Up a Svelte Project with yFiles

## What you'll build

A minimal Svelte application that renders an empty yFiles graph canvas using a
simple Svelte context to share a single `GraphComponent` instance across components.
No data yet — but the canvas will be fully interactive: you can pan by dragging
and zoom with the scroll wheel. That comes "for free" with yFiles.

---

## Prerequisites

- Node.js 18+ and npm
- A yFiles for HTML license (a `.tgz` package file and a `license.json` file).
  If you are evaluating yFiles, download the evaluation package from the
  [yWorks Customer Center](https://my.yworks.com/).

---

## 1. Scaffold the project

Create a new Vite project with the Svelte TypeScript template:

```bash
npm create vite@latest my-yfiles-svelte -- --template svelte-ts
cd my-yfiles-svelte
```

The generated project gives you a standard Svelte + TypeScript setup. Remove the
boilerplate from `src/App.svelte` — we will replace it entirely.

---

## 2. Install yFiles

yFiles for HTML is distributed as a local npm package, a `.tgz` file. See the [Working with the yFiles npm Module](https://docs.yworks.com/yfileshtml/dguide/yfiles_npm_module/) Developer's Guide section for in-depth information.

If the yFiles dependency has not been set up yet using the toplevel npm workspace, install it:

```shell
# Enter the correct path to your yFiles tgz found in your extracted yFiles for HTML package
npm install ./path/to/yfiles-<yFilesVersion>+dev.tgz
```

Here, we use the development version of the library. Again, the Developer's Guide provides more in-depth information in the [Development Mode](https://docs.yworks.com/yfileshtml/dguide/yfiles_development_mode/) chapter.

After installation, the yFiles TypeScript types are available in `node_modules`
and autocompletion works in your IDE just like any other npm package.

---

## 3. The yFiles license

yFiles requires a valid license at runtime. Without one, the library will throw
an error before rendering anything.

The tutorial apps expect the `license.json` in the `src` folder.

Load the license by assigning it to `License.value` before any other yFiles API is called.
In Svelte, you can do that at the top of `App.svelte`:

```svelte
<script lang="ts">
  import { License } from '@yfiles/yfiles'
  import licenseData from './license.json'

  // Load the yFiles license before using any yFiles API.
  License.value = licenseData as any
</script>
```

See also the Developer's Guide section on
[Licensing](https://docs.yworks.com/yfileshtml/dguide/licensing/).

---

## 4. The [`GraphComponent`](https://docs.yworks.com/yfileshtml/api/GraphComponent/)

`GraphComponent` is the central UI element in yFiles.

Svelte does not render the canvas for you — instead, you:

- Let Svelte manage a host `<div>` via `bind:this` to get a DOM reference.
- Construct a `GraphComponent` and tell it to render into that element.

To make this accessible anywhere in your component tree, we use Svelte's
context API to provide a single shared `GraphComponent` instance.

---

## 5. `graph-context.ts` — a tiny Svelte context

Create `src/graph-context.ts`:

```ts
import { getContext, setContext } from 'svelte'
import type { GraphComponent } from '@yfiles/yfiles'

/**
 * A tiny, typed Svelte context that holds a yFiles GraphComponent instance.
 */
export type GraphContext = { graphComponent: GraphComponent | null }

/**
 * Unique key used to register/retrieve the context.
 */
const key = Symbol('GraphComponentContext')

/**
 * Provides the GraphComponent to all descendants via Svelte's context API.
 */
export function provideGraphComponent(ctx: GraphContext) {
  setContext<GraphContext>(key, ctx)
}

/**
 * Retrieves the shared GraphComponent context set by `provideGraphComponent`.
 */
export function useGraphComponentContext(): GraphContext {
  const context = getContext<GraphContext>(key)
  if (!context)
    throw new Error(
      'GraphComponent context not found. Did you forget to call provideGraphComponent?',
    )
  return context
}
```

This file exports two functions:

- `provideGraphComponent(...)` — registers a simple object in Svelte's context.
- `useGraphComponentContext()` — retrieves that object from descendants and throws
  a descriptive error if it is missing.

Why keep GraphComponent in a shared graph-context?

- Future chapters will introduce additional components (e.g., toolbar) that need to access the same `GraphComponent`.
  Storing it in a shared context provides a single source of truth and avoids prop drilling.

Note for this chapter:

- In this initial setup, only `GraphView` needs the `GraphComponent`. Which means, you can skip the context entirely and
  let `GraphView` manage the `graphComponent` privately (i.e., don’t call `provideGraphComponent` in `App.svelte` and
  don’t use `useGraphComponentContext` in `GraphView.svelte`).
- We still introduce the tiny `graph-context` here so the structure stays consistent when more components join in later
  chapters.

---

## 6. `GraphView.svelte` — mounting and cleaning up the canvas

`GraphView` creates the `GraphComponent` once when the component mounts and
cleans it up when the component is destroyed. `bind:this={container}` gives a
reference to the host element that is passed to the `GraphComponent` constructor.

```svelte
<script lang="ts">
  import { GraphComponent } from '@yfiles/yfiles'
  import { useGraphComponentContext } from './graph-context'

  // The DOM element that hosts the yFiles GraphComponent canvas.
  let container: HTMLDivElement | undefined = $state()
  // Get the context for the GraphComponent.
  const graphContext = useGraphComponentContext()

  $effect(() => {
    if (container) {
      // Initialize the GraphComponent, telling it to render inside our `container` div.
      const graphComponent = new GraphComponent(container)
      // Store the GraphComponent in the context for other components to access.
      graphContext.graphComponent = graphComponent

      return () => {
        // Detach the GraphComponent from the DOM and release resources.
        graphComponent.cleanUp()
        // Clear the context when the component is destroyed.
        graphContext.graphComponent = null
      }
    }
  })
</script>

<!-- This div is the host for the yFiles component. -->
<div bind:this={container} style="width: 100%; height: 100%;"></div>
```

`GraphView` has a single responsibility: own and mount the canvas. It does not
know how the context is created — only that it can store the instance there for
others to read when needed in later chapters.

---

## 7. Wire it up in `App.svelte`

`App.svelte` loads the license and provides the shared context object for all
descendants. The outer container fills the viewport so the canvas has a size.

```svelte
<script lang="ts">
  import GraphView from './GraphView.svelte'
  import { License } from '@yfiles/yfiles'
  import licenseData from './license.json'
  import { provideGraphComponent } from './graph-context'

  // Load the yFiles license before using any yFiles API.
  License.value = licenseData as any

  // Provide a single, shared GraphComponent instance to all descendant components
  // via Svelte's context API. Descendants can retrieve it with `useGraphComponentContext()`.
  // We use $state to make the context reactive.
  const graphContext = $state({ graphComponent: null })
  provideGraphComponent(graphContext)
</script>

<main>
  <div class="graph-container" style="width: 100vw; height: 100vh;">
    <GraphView />
  </div>
</main>
```

The key points:

- License is assigned before any yFiles API calls.
- A simple object `{ graphComponent: null }` becomes the shared context.
- The host `<div>` must have an explicit size — `100vw × 100vh` fills the viewport.

---

## 8. Run it

```bash
npm run dev
```

Open `http://localhost:5173`. You should see a blank white canvas. Try panning
(click and drag) and zooming (scroll wheel) — yFiles enables both by default.

---

## Key concepts

| Concept          | Summary                                                                                |
| ---------------- | -------------------------------------------------------------------------------------- |
| `License.value`  | Must be set before any yFiles API call.                                                |
| `GraphComponent` | The yFiles GraphComponent is the main view component that visualizes a graph instance. |
| Svelte context   | `provideGraphComponent`/`useGraphComponentContext` share a single instance.            |
| `bind:this`      | Gives a reference to a DOM element to pass into `new GraphComponent(...)`.             |
| `$effect`        | Reactive effect to create and clean up the canvas once the DOM is ready.               |

---

## Next chapter

[Chapter 2: Displaying a Graph →](../02-first-graph/README.md)

In the next chapter we'll use the `IGraph` API to create nodes and edges
programmatically inside a `GraphView`, and apply a layout algorithm to
arrange them automatically.
