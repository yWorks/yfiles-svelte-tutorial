<script lang="ts">
  import {
    Graph,
    GraphComponent,
    GraphItemTypes,
    GraphViewerInputMode,
    IModelItem,
    Size,
  } from '@yfiles/yfiles'
  import type { GraphData } from './types'
  import { initializeGraphBuilder } from './buildGraph'
  import { createDefaultEdgeStyle, createDefaultLabelStyle } from './styles'
  import InfoPanel from './InfoPanel.svelte'
  import { useGraphComponentContext } from './graph-context'

  // Props: the plain data used to (re)build the graph.
  let { graphData }: { graphData: GraphData } = $props()

  // The DOM element that hosts the yFiles GraphComponent canvas.
  let container: HTMLDivElement | undefined = $state()
  // Get the context for the GraphComponent.
  const graphContext = useGraphComponentContext()

  // The GraphBuilder instance and its sources are created once and then reused.
  let updateGraph: ((data: GraphData) => Promise<void>) | undefined = $state()

  // Keep track of the last clicked item to show in the overlay panel.
  let currentItem: IModelItem | null = $state(null)

  $effect(() => {
    if (container) {
      // Initialize the GraphComponent, telling it to render inside our `container` div.
      const graphComponent = new GraphComponent(container)
      graphComponent.graph.nodeDefaults.size = new Size(140, 40)

      // Defaults for new edges and node labels.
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

      // Listen for current-item changes and mirror into Svelte state.
      const onCurrentItemChanged = () => {
        currentItem = graphComponent.currentItem
      }
      graphComponent.addEventListener('current-item-changed', onCurrentItemChanged)

      updateGraph = initializeGraphBuilder(graphComponent)

      // Set the shared GraphComponent so other components (e.g., Toolbar) can use it
      graphContext.graphComponent = graphComponent

      return () => {
        // Discard the graph and its listeners by replacing it, then detach the component.
        inputMode.removeEventListener('canvas-clicked', handleCanvasClicked)
        graphComponent.removeEventListener('current-item-changed', onCurrentItemChanged)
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
  Render the GraphComponent and an overlay InfoPanel inside a positioned wrapper.
  The wrapper ensures the absolute panel is aligned with the canvas area.
-->
<div style="position: relative; width: 100%; height: 100%;">
  <div bind:this={container} style="width: 100%; height: 100%;"></div>
  <InfoPanel {currentItem} />
</div>
