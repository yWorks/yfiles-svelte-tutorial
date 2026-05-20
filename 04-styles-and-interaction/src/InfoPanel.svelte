<script lang="ts">
  import { IEdge, IModelItem, INode } from '@yfiles/yfiles'
  import type { NodeData } from './types'

  // The current graph item clicked by the user (or null).
  let { currentItem }: { currentItem: IModelItem | null } = $props()

  // Derived state for the panel content.
  let nodeData = $derived(currentItem instanceof INode ? (currentItem.tag as NodeData) : null)
  let edgeSourceName = $derived(
    currentItem instanceof IEdge ? (currentItem.sourceNode.tag as NodeData).name : '',
  )
  let edgeTargetName = $derived(
    currentItem instanceof IEdge ? (currentItem.targetNode.tag as NodeData).name : '',
  )
</script>

{#if currentItem}
  <div class="panel">
    {#if nodeData}
      <div class="muted">Node</div>
      <h4 class="title">You clicked on '{nodeData.name}'</h4>
      <div>Type: <code>{nodeData.type}</code></div>
    {:else if edgeSourceName}
      <div class="muted">Edge</div>
      <h4 class="title">Connection</h4>
      <div>Between '{edgeSourceName}' and '{edgeTargetName}'</div>
    {:else}
      <div class="muted">Other item</div>
    {/if}
  </div>
{/if}

<style>
  .panel {
    position: absolute;
    right: 12px;
    top: 12px;
    width: 260px;
    padding: 12px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.7);
    color: white;
    font-family: system-ui, Arial, sans-serif;
    pointer-events: none; /* don't block interactions with the canvas */
  }

  .muted {
    color: #d5d5d5;
    font-size: 12px;
  }

  .title {
    font-weight: 600;
    margin: 0 0 8px 0;
  }
</style>
