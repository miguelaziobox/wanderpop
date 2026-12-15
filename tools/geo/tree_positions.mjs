// Let navigation avoid trees even when their render chunks are unloaded.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const directory=new URL('../../public/city-data/alcobaca/chunks/',import.meta.url);
const trees=readdirSync(directory).filter(name=>/^c_.*\.json$/.test(name)).sort().flatMap(name=>{
  const chunk=JSON.parse(readFileSync(new URL(name,directory),'utf8'));
  return chunk.trees.map(tree=>tree.position);
});
writeFileSync(new URL('../../src/world/treePositions.json',import.meta.url),JSON.stringify(trees)+'\n');
