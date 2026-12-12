import { buildHostGeometry } from "./formation";
const geometry = buildHostGeometry();
self.postMessage(geometry, {
  transfer: Object.values(geometry).map((array) => array.buffer),
});
self.close();
