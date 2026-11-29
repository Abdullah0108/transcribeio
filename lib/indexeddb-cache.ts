interface CachedResponse {
  url: string;
  body: ArrayBuffer;
  status: number;
  statusText: string;
  headers: [string, string][];
}

export class IndexedDbModelCache {
  private database: Promise<IDBDatabase> | null = null;

  private openDatabase(): Promise<IDBDatabase> {
    if (this.database) return this.database;
    this.database = new Promise((resolve, reject) => {
      const request = indexedDB.open("voicescript-model-cache", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("responses", { keyPath: "url" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error("Could not open the model cache."));
      request.onblocked = () =>
        reject(new Error("The model cache is busy in another browser tab."));
    });
    return this.database;
  }

  async match(request: string): Promise<Response | undefined> {
    const database = await this.openDatabase();
    const entry = await new Promise<CachedResponse | undefined>((resolve, reject) => {
      const transaction = database.transaction("responses", "readonly");
      const query = transaction.objectStore("responses").get(request);
      query.onsuccess = () => resolve(query.result as CachedResponse | undefined);
      query.onerror = () =>
        reject(query.error ?? new Error("Could not read the model cache."));
    });
    if (!entry) return undefined;
    return new Response(entry.body, {
      status: entry.status,
      statusText: entry.statusText,
      headers: entry.headers,
    });
  }

  async put(request: string, response: Response): Promise<void> {
    const database = await this.openDatabase();
    const entry: CachedResponse = {
      url: request,
      body: await response.clone().arrayBuffer(),
      status: response.status,
      statusText: response.statusText,
      headers: [...response.headers.entries()],
    };

    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction("responses", "readwrite");
      transaction.objectStore("responses").put(entry);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not save the model cache."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Saving the model cache was interrupted."));
    });
  }

  async delete(request: string): Promise<boolean> {
    const database = await this.openDatabase();
    return new Promise<boolean>((resolve, reject) => {
      const transaction = database.transaction("responses", "readwrite");
      const store = transaction.objectStore("responses");
      const query = store.getKey(request);
      query.onsuccess = () => {
        const exists = query.result !== undefined;
        store.delete(request);
        transaction.oncomplete = () => resolve(exists);
      };
      query.onerror = () =>
        reject(query.error ?? new Error("Could not remove the cached model."));
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not remove the cached model."));
    });
  }
}
