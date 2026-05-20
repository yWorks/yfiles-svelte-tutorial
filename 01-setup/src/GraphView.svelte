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

<!--
  This div is the host for the yFiles component.
  `bind:this` gives us a direct reference to the DOM element,
  which we pass to the GraphComponent constructor.
-->
<div bind:this={container} style="width: 100%; height: 100%;"></div>
