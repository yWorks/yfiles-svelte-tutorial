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

  // Create the executor once and reuse it for every layout run.
  //
  // This is important: createWebWorkerMessageHandler sets up a message
  // channel on the worker instance.  Creating a new LayoutExecutorAsync
  // (and therefore a new message handler) on every layout call registers
  // multiple competing listeners on the same worker, so responses can be
  // routed to the wrong executor — causing layouts to hang indefinitely.
  const executor = new LayoutExecutorAsync({
    messageHandler: LayoutExecutorAsync.createWebWorkerMessageHandler(worker),
    graphComponent,
    animationDuration: '0.5s',
    animateViewport: true,
  })

  async function updateGraph(data: GraphData): Promise<void> {
    // Replace the data on each source …
    builder.setData(nodesSource, data.nodesSource)
    builder.setData(edgesSource, data.edgesSource)

    // … then reconcile the graph with the new data.
    builder.updateGraph()

    // Start (or restart) the async layout on the worker and animate to the result.
    await executor.start()
  }

  return updateGraph
}
