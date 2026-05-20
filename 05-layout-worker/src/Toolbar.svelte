<script lang="ts">
  import { Command } from '@yfiles/yfiles'
  import { useGraphComponentContext } from './graph-context'

  // Access the shared GraphComponent instance via Svelte context
  const graphContext = useGraphComponentContext()

  function exec(cmd: Command, param?: unknown) {
    graphContext.graphComponent?.executeCommand(cmd, param as any)
  }

  async function fit() {
    if (graphContext.graphComponent) {
      await graphContext.graphComponent.fitGraphBounds({ animated: true })
    }
  }
</script>

<div class="toolbar">
  <button onclick={() => exec(Command.INCREASE_ZOOM)}>Zoom In</button>
  <button onclick={() => exec(Command.DECREASE_ZOOM)}>Zoom Out</button>
  <button onclick={() => exec(Command.ZOOM, 1)}>100%</button>
  <button onclick={fit}>Fit</button>
</div>

<style>
  .toolbar {
    display: flex;
    gap: 8px;
    align-items: center;
  }
</style>
