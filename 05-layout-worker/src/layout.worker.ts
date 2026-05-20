// Web Worker for running yFiles layout off the main thread.
// This module runs in an isolated worker context. It must set the yFiles license
// independently and then initialize the async layout worker with the chosen
// algorithm.

import { HierarchicalLayout, LayoutExecutorAsyncWorker, License } from '@yfiles/yfiles'
import licenseData from './license.json'

// Workers don't share globals with the main thread, so set the license here, too.
License.value = licenseData as any

// Wire the worker up: when the main thread posts a layout request, yFiles will
// deserialize the LayoutGraph and invoke this callback. We create and apply the
// layout algorithm and yFiles takes care of sending the result back.
LayoutExecutorAsyncWorker.initializeWebWorker((graph) => {
  const layout = new HierarchicalLayout()
  layout.applyLayout(graph)
})
