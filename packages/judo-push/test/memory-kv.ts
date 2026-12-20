/** 시험용 KV(필요한 메서드만) */
export class MemoryKV {
  data = new Map<string, { value: string; metadata: unknown }>();

  async get(key: string, type?: 'json') {
    const hit = this.data.get(key);
    if (hit === undefined) return null;
    return type === 'json' ? JSON.parse(hit.value) : hit.value;
  }
  async getWithMetadata(key: string, type?: 'json') {
    const hit = this.data.get(key);
    if (hit === undefined) return { value: null, metadata: null };
    return { value: type === 'json' ? JSON.parse(hit.value) : hit.value, metadata: hit.metadata ?? null };
  }
  async put(key: string, value: string, options?: { metadata?: unknown }) {
    this.data.set(key, { value, metadata: options?.metadata ?? null });
  }
  async delete(key: string) {
    this.data.delete(key);
  }
  async list({ prefix = '', cursor }: { prefix?: string; cursor?: string } = {}) {
    const all = [...this.data.entries()].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => a.localeCompare(b));
    const start = cursor === undefined ? 0 : Number(cursor);
    const page = all.slice(start, start + 2);
    const next = start + page.length;
    return {
      keys: page.map(([name, v]) => ({ name, metadata: v.metadata })),
      list_complete: next >= all.length,
      cursor: String(next),
    };
  }
}

export const asKV = (kv: MemoryKV) => kv as unknown as KVNamespace;
