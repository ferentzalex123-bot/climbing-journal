/* The journal on this phone: records and pictures in IndexedDB. Only what changed is written, with the time it changed;
   a removed record stays behind as a marker, so a later sync can remove it online too. */
let db, saved = new Map(), busy = Promise.resolve(), last = 0;
const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = tx.onerror = () => no(tx.error || Error('Not saved')); });
const all = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

async function open() {
  if (db) return db;
  const req = indexedDB.open('climbing-journal', 1);
  req.onupgradeneeded = () => { req.result.createObjectStore('records', { keyPath: 'id' }); req.result.createObjectStore('photos'); };
  db = await all(req);
  db.onclose = () => { db = null; }; // iOS can drop the connection while the app is in the background
  db.onversionchange = () => { db.close(); db = null; };
  return db;
}

/* everything as it is written, removal markers and times of change too */
export const raw = async () => all((await open()).transaction('records').objectStore('records').getAll());

export async function load() {
  const tx = (await open()).transaction(['records', 'photos']), p = tx.objectStore('photos');
  const [records, ids, blobs] = await Promise.all([all(tx.objectStore('records').getAll()), all(p.getAllKeys()), all(p.getAll())]);
  const live = records.filter(r => !r.deleted);
  saved = new Map(live.map(({ updated, ...r }) => [r.id, JSON.stringify(r)]));
  return { records: live, photos: new Map(ids.map((id, i) => [id, blobs[i]])) };
}

/* Saves wait for each other. A failed one leaves `saved` as it was, so the next save tries the same changes again. */
export function save(records, photos = new Map()) {
  const next = new Map(records.map(r => [r.id, JSON.stringify(r)]));
  return busy = busy.catch(() => { }).then(async () => {
    last = Math.max(Date.now(), last + 1); // two changes never share a time, or the second would look already sent
    const put = [...next].filter(([id, json]) => saved.get(id) !== json), gone = [...saved.keys()].filter(id => !next.has(id)), updated = last;
    if (!put.length && !gone.length && !photos.size) return;
    const tx = (await open()).transaction(['records', 'photos'], 'readwrite', { durability: 'strict' }), end = done(tx), store = tx.objectStore('records');
    for (const [, json] of put) store.put({ ...JSON.parse(json), updated });
    for (const id of gone) store.put({ id, type: JSON.parse(saved.get(id)).type, deleted: 1, updated });
    for (const [id, blob] of photos) tx.objectStore('photos').put(blob, id);
    await end;
    saved = next;
  });
}

export async function dropPhotos(ids) {
  if (!ids.length) return;
  const tx = (await open()).transaction('photos', 'readwrite'), end = done(tx);
  for (const id of ids) tx.objectStore('photos').delete(id);
  await end;
}
