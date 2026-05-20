<script lang="ts">
  import { Graph, GraphComponent, Size } from '@yfiles/yfiles'
  import type { GraphData } from './types'
  import { initializeGraphBuilder } from './buildGraph'
  import { useGraphComponentContext } from './graph-context'

  // Props: the plain data used to (re)build the graph.
  let { graphData }: { graphData: GraphData } = $props()

  // The DOM element that hosts the yFiles GraphComponent canvas.
  let container: HTMLDivElement | undefined = $state()
  // Get the context for the GraphComponent.
  const graphContext = useGraphComponentContext()

  // The GraphBuilder instance and its sources are created once and then reused.
  let updateGraph: ((data: GraphData) => Promise<void>) | undefined = $state()

  $effect(() => {
    if (container) {
      // Initialize the GraphComponent, telling it to render inside our `container` div.
      const graphComponent = new GraphComponent(container)
      graphComponent.graph.nodeDefaults.size = new Size(140, 40)

      // Create the GraphBuilder and save its update function for later.
      updateGraph = initializeGraphBuilder(graphComponent)

      // Store the GraphComponent in the context for other components to access.
      graphContext.graphComponent = graphComponent

      return () => {
        // Discard the graph and its listeners by replacing it, then detach the component.
        graphComponent.graph = new Graph()
        graphComponent.cleanUp()
        // Clear the context when the component is destroyed.
        graphContext.graphComponent = null
      }
    }
  })

  // Keep the graph in sync with the latest `graphData`.
  $effect(() => {
    if (updateGraph && graphData) {
      updateGraph(graphData).catch(console.error)
    }
  })
</script>

<!--
  This div is the host for the yFiles component.
  `bind:this` gives us a direct reference to the DOM element,
  which we pass to the GraphComponent constructor.
-->
<div bind:this={container} style="width: 100%; height: 100%;"></div>
