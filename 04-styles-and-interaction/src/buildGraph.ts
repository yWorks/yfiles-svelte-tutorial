import { GraphBuilder, GraphComponent, HierarchicalLayout } from '@yfiles/yfiles'
import type { EdgeData, GraphData, NodeData } from './types'
import { getNodeStyle } from './styles'

export function initializeGraphBuilder(
  graphComponent: GraphComponent,
): (data: GraphData) => Promise<void> {
  // Create a GraphBuilder that maps our plain data objects to graph elements.
  const builder = new GraphBuilder(graphComponent.graph)

  // createNodesSource tells the builder:
  //  - which array to read nodes from (starts empty here)
  //  - how to derive a stable ID from each data item (used to match
  //    items across updateGraph() calls without rebuilding from scratch)
  const nodesSource = builder.createNodesSource<NodeData>({
    data: [] as NodeData[],
    id: (item) => item.id,
  })

  // Map a data property to the node's visible label.
  nodesSource.nodeCreator.createLabelBinding((item) => item.name)
  // Store the entire node data on the node's tag for later retrieval (e.g., clicks)
  nodesSource.nodeCreator.tagProvider = (item) => item
  // Provide a freshly created style based on the node's `type`
  nodesSource.nodeCreator.styleProvider = (item) => getNodeStyle(item.type)

  // Register the edge data and resolve source/target node IDs.
  const edgesSource = builder.createEdgesSource<EdgeData>({
    data: [] as EdgeData[],
    sourceId: (item) => item.fromNode,
    targetId: (item) => item.toNode,
  })
  // Store the edge data on the edge's tag as well
  edgesSource.edgeCreator.tagProvider = (item) => item

  async function updateGraph(data: GraphData): Promise<void> {
    // Replace the data on each source …
    builder.setData(nodesSource, data.nodesSource)
    builder.setData(edgesSource, data.edgesSource)

    // … then reconcile the graph with the new data.
    builder.updateGraph()

    // Compute positions for all nodes/edges with a hierarchical layout and animate to the new positions.
    await graphComponent.applyLayoutAnimated(new HierarchicalLayout())
  }

  return updateGraph
}
