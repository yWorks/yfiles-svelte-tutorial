<script lang="ts">
  import { Graph, GraphComponent, HierarchicalLayout } from '@yfiles/yfiles'
  import { buildGraph } from './buildGraph'
  import { useGraphComponentContext } from './graph-context'

  let container: HTMLDivElement | undefined = $state()
  const graphContext = useGraphComponentContext()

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
</script>

<!--
  This div is the host for the yFiles component.
  `bind:this` gives us a direct reference to the DOM element,
  which we pass to the GraphComponent constructor.
-->
<div bind:this={container} style="width: 100%; height: 100%;"></div>
