import { GraphBuilder, GraphComponent, HierarchicalLayout } from '@yfiles/yfiles'
import type { EdgeData, GraphData, NodeData } from './types'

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

  // createLabelBinding maps a data property to the node's visible label.
  nodesSource.nodeCreator.createLabelBinding((item) => item.name)

  // createEdgesSource tells the builder which array holds edge data and
  // how to resolve source/target node IDs from each edge data item.
  const edgesSource = builder.createEdgesSource<EdgeData>({
    data: [] as EdgeData[],
    sourceId: (item) => item.fromNode,
    targetId: (item) => item.toNode,
  })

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
