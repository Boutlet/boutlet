import { openDB } from 'idb';

const IDB_NAME = 'boutlet';
const IDB_VERSION = 1;

const idb = openDB(IDB_NAME, IDB_VERSION, {
  upgrade(db) {
    if (!db.objectStoreNames.contains('todos')) {
      db.createObjectStore('todos', { keyPath: 'id', autoIncrement: true });
    }
  },
});

export default idb;
