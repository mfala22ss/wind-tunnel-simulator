/* Sparse matrix tools: the node graph of a mesh and a direct solver for symmetric systems. */
Tunnel.part(function (Tunnel) {
  /* Row-by-row list of which nodes share a triangle. slot[9e + 3i + j] is where entry (i, j) of triangle e lives. */
  Tunnel.graph = function (count, triangles) {
    const near = Array.from({ length: count }, (_, i) => new Set([i]));
    for (let t = 0; t < triangles.length; t += 3) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) near[triangles[t + i]].add(triangles[t + j]);
    const start = new Int32Array(count + 1), column = [], diagonal = new Int32Array(count);
    near.forEach((set, i) => { [...set].sort((a, b) => a - b).forEach((j) => { if (j === i) diagonal[i] = column.length; column.push(j); }); start[i + 1] = column.length; });
    const slot = new Int32Array(3 * triangles.length);
    for (let t = 0; t < triangles.length; t += 3) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const row = triangles[t + i], want = triangles[t + j]; let k = start[row]; while (column[k] !== want) k++;
      slot[3 * t + 3 * i + j] = k;
    }
    return { count, start, column: Int32Array.from(column), diagonal, slot };
  };

  /* Elimination order by repeated halving of the mesh (nested dissection), which keeps the factor small. */
  function dissect({ start, column, count }, x, y) {
    const order = [], group = new Int32Array(count); let label = 0;
    (function split(nodes) {
      if (nodes.length <= 24) { order.push(...nodes); return; }
      let ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity;
      for (const n of nodes) { if (x[n] < ax) ax = x[n]; if (x[n] > bx) bx = x[n]; if (y[n] < ay) ay = y[n]; if (y[n] > by) by = y[n]; }
      const along = bx - ax > by - ay ? x : y;
      nodes.sort((p, q) => along[p] - along[q]);
      const half = nodes.length >> 1, right = nodes.slice(half), id = ++label;
      for (const n of right) group[n] = id;
      const left = [], wall = [];
      for (const n of nodes.slice(0, half)) { let touches = false; for (let k = start[n]; k < start[n + 1]; k++) if (group[column[k]] === id) touches = true; (touches ? wall : left).push(n); }
      split(left); split(right); order.push(...wall);
    })(Array.from({ length: count }, (_, i) => i));
    return Int32Array.from(order);
  }

  /* A = L D L^T. The pattern is analysed once; factor() can be repeated as the values change. */
  Tunnel.DirectSolver = class {
    constructor(graph, x, y) {
      const { count, start, column } = graph;
      this.graph = graph; this.order = dissect(graph, x, y); this.rank = new Int32Array(count);
      this.order.forEach((n, i) => (this.rank[n] = i));
      const parent = (this.parent = new Int32Array(count).fill(-1)), flag = new Int32Array(count).fill(-1), size = new Int32Array(count);
      for (let k = 0; k < count; k++) {
        flag[k] = k;
        for (let p = start[this.order[k]]; p < start[this.order[k] + 1]; p++) for (let i = this.rank[column[p]]; i < k && flag[i] !== k; i = parent[i]) { if (parent[i] < 0) parent[i] = k; size[i]++; flag[i] = k; }
      }
      this.first = new Int32Array(count + 1); for (let k = 0; k < count; k++) this.first[k + 1] = this.first[k] + size[k];
      this.row = new Int32Array(this.first[count]); this.value = new Float64Array(this.first[count]); this.pivot = new Float64Array(count); this.work = new Float64Array(count);
    }
    factor(matrix) {
      const { graph: { count, start, column }, order, rank, parent, first, row, value, pivot, work } = this;
      const flag = new Int32Array(count).fill(-1), filled = new Int32Array(count), path = new Int32Array(count), stack = new Int32Array(count);
      work.fill(0);
      for (let k = 0; k < count; k++) {
        let top = count; flag[k] = k; let d = 0;
        for (let p = start[order[k]]; p < start[order[k] + 1]; p++) {
          let i = rank[column[p]];
          if (i > k) continue;
          if (i === k) { d = matrix[p]; continue; }
          work[i] += matrix[p]; let length = 0;
          for (; flag[i] !== k; i = parent[i]) { path[length++] = i; flag[i] = k; }
          while (length > 0) stack[--top] = path[--length];
        }
        for (; top < count; top++) {
          const i = stack[top], v = work[i], end = first[i] + filled[i]; work[i] = 0;
          for (let p = first[i]; p < end; p++) work[row[p]] -= value[p] * v;
          const l = v / pivot[i]; d -= l * v; row[end] = k; value[end] = l; filled[i]++;
        }
        pivot[k] = d;
      }
    }
    solve(b, out) {
      const { order, first, row, value, pivot, work } = this, count = order.length;
      for (let k = 0; k < count; k++) work[k] = b[order[k]];
      for (let k = 0; k < count; k++) { const v = work[k]; for (let p = first[k]; p < first[k + 1]; p++) work[row[p]] -= value[p] * v; }
      for (let k = count - 1; k >= 0; k--) { let v = work[k] / pivot[k]; for (let p = first[k]; p < first[k + 1]; p++) v -= value[p] * work[row[p]]; work[k] = v; }
      for (let k = 0; k < count; k++) out[order[k]] = work[k];
    }
  };
});
