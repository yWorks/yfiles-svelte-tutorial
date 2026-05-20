import { IGraph, Size } from '@yfiles/yfiles'

/**
 * Populates the given graph with a tiny component-dependency example.
 */
export function buildGraph(graph: IGraph): void {
  // Set a default node size once so all subsequently created nodes
  // automatically get the same dimensions.
  graph.nodeDefaults.size = new Size(140, 40)

  // Create nodes with labels using the options-object overload.
  const app = graph.createNode({ labels: ['App'] })
  const router = graph.createNode({ labels: ['Router'] })
  const store = graph.createNode({ labels: ['Store'] })
  const header = graph.createNode({ labels: ['Header'] })
  const dashboard = graph.createNode({ labels: ['Dashboard'] })
  const settings = graph.createNode({ labels: ['Settings'] })
  const api = graph.createNode({ labels: ['API Client'] })

  // Connect nodes with directed edges (source -> target).
  graph.createEdge(app, router)
  graph.createEdge(app, store)
  graph.createEdge(app, header)
  graph.createEdge(router, dashboard)
  graph.createEdge(router, settings)
  graph.createEdge(store, api)
  graph.createEdge(dashboard, api)
}
