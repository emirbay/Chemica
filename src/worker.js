/*
 * Keeps the chemistry engine answering. It runs in a Web Worker, and the code
 * around it waits forever if that worker dies or takes too long.
 */

/** Formats for which the engine needs the library of amino acids, nucleotides and so on. */
const WITH_LIBRARY = /helm|idt|sequence|fasta|axo|biln|monomer/i;
const HELM = /^\s*(PEPTIDE|RNA|DNA|CHEM|BLOB)\d+\{/;
const LIMIT = 30000; // ketcher-standalone stops listening after this time

/**
 * @param {Function} create makes the service, which starts its worker
 * @returns {{ service: object, guard: Function }} guard(call) is the call with restart and time limit
 */
export function keepAlive(create) {
  const Native = globalThis.Worker;
  let how;
  globalThis.Worker = function Worker(...args) {
    how = args;
    return new Native(...args);
  };
  let service;
  try {
    service = create();
  } finally {
    globalThis.Worker = Native;
  }
  let onDeath = () => {};

  const watch = (worker) => {
    const post = worker.postMessage.bind(worker);
    // The library is over a megabyte, goes along with every call, and the engine
    // does not release it: after some 1500 calls it ran out of memory.
    worker.postMessage = (message) => {
      const { options, format, struct } = message?.data || {};
      if (options?.monomerLibrary && !options['input-format'] && !WITH_LIBRARY.test(format) && !HELM.test(struct)) delete options.monomerLibrary;
      post(message);
    };
    worker.onerror = (e) => {
      e.preventDefault?.();
      onDeath(new Error('The chemistry engine stopped unexpectedly'));
    };
  };
  const restart = () => {
    if (!how) return;
    const old = service.worker;
    service.worker = new Native(...how);
    service.worker.onmessage = old.onmessage;
    watch(service.worker);
    old.onmessage = null;
    old.onerror = null;
    old.terminate();
  };
  if (service.worker) watch(service.worker);

  /** Calls run one at a time (see service.js), so a death belongs to the running call. */
  const once = (call, args) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      restart();
      reject(new Error('The chemistry engine took too long; the structure may be too large'));
    }, (args[1]?.['request-timeout'] || LIMIT) + 500);
    onDeath = (e) => {
      clearTimeout(timer);
      restart();
      reject(Object.assign(e, { died: true }));
    };
    call(...args).then(resolve, reject).finally(() => clearTimeout(timer));
  });
  const guard = (call) => async (...args) => {
    try {
      return await once(call, args);
    } catch (e) {
      if (!e?.died) throw e;
      return once(call, args);
    }
  };
  return { service, guard };
}
