<script lang="ts">
  import GraphView from './GraphView.svelte'
  import { type GraphData } from './types'
  import rawData from './graph-data.json'
  import licenseData from './license.json'
  import { License } from '@yfiles/yfiles'
  import { provideGraphComponent } from './graph-context'

  const initialData = rawData as GraphData

  // Load the yFiles license before using any yFiles API.
  License.value = licenseData as any

  // Provide a single, shared GraphComponent instance to all descendant components
  // via Svelte's context API. Descendants can retrieve it with `useGraphComponentContext()`.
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
        // Connect the new service: API Gateway (2) -> new service -> Database (6)
        { fromNode: 2, toNode: newId },
        { fromNode: newId, toNode: 6 },
      ],
    }
  }

  function reset() {
    // Restore the original dataset
    graphData = initialData
  }
</script>

<main style="height: 100vh; display: flex; flex-direction: column;">
  <div style="padding: 8px; display: flex; gap: 8px; align-items: center;">
    <button onclick={addService}>Add Service</button>
    <button onclick={reset}>Reset</button>
  </div>
  <div style="flex: 1; min-height: 0;">
    <!-- Pass the data into the GraphView; it will sync via updateGraph. -->
    <GraphView {graphData} />
  </div>
</main>
