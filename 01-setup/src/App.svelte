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
