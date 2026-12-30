// Generate each stream exactly once, and save it before any ranking.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Resources } from 'openchemlib';
import { sample } from '../../src/conformer-model.js';

if (isMainThread) {
  const root = process.argv[2], out = join(root,'samples');
  mkdirSync(out,{recursive:true});
  const queue = readFileSync(join(root,'input.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line))
    .filter(row => !existsSync(join(out,row.cod+'.gz')));
  const start = Date.now(), total = queue.length;
  let done = 0, failed = 0;
  function run() {
    if (!queue.length) return;
    const worker = new Worker(new URL(import.meta.url), {workerData:out});
    function next() {
      if (!queue.length) { worker.terminate(); return; }
      worker.postMessage(queue.shift());
    }
    worker.on('message', ({cod,error})=>{
      done++;
      if (error) { failed++; console.log(cod,error); }
      if (done%50 === 0 || done===total) console.log(done,'/',total,'failed',failed,'seconds',Math.round((Date.now()-start)/1000));
      next();
    });
    next();
  }
  for (let i=0;i<Number(process.argv[3]||8);i++) run();
} else {
  Resources.registerFromNodejs();
  parentPort.on('message',input=>{
    const {cod} = input;
    const dest=join(workerData,cod+'.gz');
    let result;
    try {
      result=sample(input);
      for (const row of result.candidates) delete row.observed;
    } catch(e) { result={error:e.message || 'Worker failure'}; }
    writeFileSync(dest+'.tmp',gzipSync(JSON.stringify(result),{level:1}));
    renameSync(dest+'.tmp',dest);
    parentPort.postMessage({cod,error:result.error});
  });
}
