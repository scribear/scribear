// @vitest-environment node
// Exercise real gzip decompression and SHA-256; replace network, storage,
// and the Worker transport so tests never download actual model weights.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  type BrowserModel,
  MozillaBergamotBacking,
  toMozillaLanguage,
} from '#src/mozilla-bergamot-backing.js';

type ModelRecord = BrowserModel['record'];
const ORIGIN = 'https://scribear.test';
const REGISTRY = '/mozilla-models/db/models.json';
const PAIR = { from: 'en', to: 'es' };
const artifacts = new Map<string, Uint8Array<ArrayBuffer>>();
const cacheEntries = new Map<string, Response>();
let records: ModelRecord[];

const fetchMock =
  vi.fn<(url: string, options?: RequestInit) => Promise<Response>>();
const cache = {
  match: vi.fn((url: string) =>
    Promise.resolve(cacheEntries.get(url)?.clone()),
  ),
  put: vi.fn((url: string, response: Response) => {
    cacheEntries.set(url, response.clone());
    return Promise.resolve();
  }),
  delete: vi.fn((url: string) => Promise.resolve(cacheEntries.delete(url))),
};
const openCache = vi.fn(() => Promise.resolve(cache));

function artifact(path: string): ModelRecord['files']['model'] {
  artifacts.set(
    `${ORIGIN}/mozilla-models/${path}`,
    new Uint8Array(gzipSync(path)),
  );
  return {
    path,
    uncompressedSize: Buffer.byteLength(path),
    uncompressedHash: createHash('sha256').update(path).digest('hex'),
  };
}

function model(
  from = 'en',
  to = 'es',
  overrides: Partial<ModelRecord> = {},
): ModelRecord {
  return {
    architecture: 'base-memory',
    releaseStatus: 'Release',
    sourceLanguage: from,
    targetLanguage: to,
    files: {
      model: artifact(`${from}-${to}/model.gz`),
      lexicalShortlist: artifact(`${from}-${to}/shortlist.gz`),
      vocab: artifact(`${from}-${to}/vocab.gz`),
    },
    ...overrides,
  };
}

function backing(
  options: Partial<
    ConstructorParameters<typeof MozillaBergamotBacking>[0]
  > = {},
): MozillaBergamotBacking {
  return new MozillaBergamotBacking({
    workerUrl: '/client/bergamot/translator-worker.js',
    ...options,
  });
}

interface WorkerRequest {
  id: number;
  name: string;
  args: unknown[];
}

class FakeWorker extends EventTarget {
  static instances: FakeWorker[] = [];
  readonly terminate = vi.fn();
  readonly postMessage = vi.fn((request: WorkerRequest) => {
    // Model the browser boundary: callbacks here must raise DataCloneError.
    structuredClone(request);
  });

  constructor(readonly url: string) {
    super();
    FakeWorker.instances.push(this);
  }

  reply(data: {
    id: number;
    result?: unknown;
    error?: { message: string; stack?: string };
  }): void {
    this.dispatchEvent(new MessageEvent('message', { data }));
  }

  fail(error: Error): void {
    this.dispatchEvent(
      Object.assign(new Event('error'), { error, message: error.message }),
    );
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  artifacts.clear();
  cacheEntries.clear();
  FakeWorker.instances = [];
  records = [model(), model('en', 'fr')];
  openCache.mockImplementation(() => Promise.resolve(cache));
  cache.put.mockImplementation((url, response) => {
    cacheEntries.set(url, response.clone());
    return Promise.resolve();
  });
  fetchMock.mockImplementation((url, options) => {
    options?.signal?.throwIfAborted();
    if (url === REGISTRY)
      return Promise.resolve(Response.json({ models: { test: records } }));
    const data = artifacts.get(url);
    if (data === undefined) throw new Error(`Unexpected download: ${url}`);
    return Promise.resolve(
      new Response(data, {
        headers: { 'content-length': String(data.byteLength) },
      }),
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('location', { origin: ORIGIN });
  vi.stubGlobal('caches', { open: openCache });
  vi.stubGlobal('Worker', FakeWorker);
});

afterEach(() => vi.unstubAllGlobals());

describe('Mozilla model discovery', () => {
  it.each([
    [' EN ', 'en'],
    ['zh-TW', 'zh_hant'],
    ['zh-Hant', 'zh_hant'],
  ])('maps UI language %s to registry language %s', (input, expected) => {
    expect(toMozillaLanguage(input)).toBe(expected);
  });

  it('selects one released model per pair, preferring the smallest architecture and stable release', async () => {
    const chosen = model();
    records = [
      model('en', 'es', { architecture: 'base' }),
      model('en', 'es', { architecture: 'tiny' }),
      model('en', 'es', { releaseStatus: 'ReleaseCandidate' }),
      chosen,
      model('en', 'ja', { releaseStatus: 'development' }),
      model('en', 'de', { releaseStatus: null }),
      model('es', 'en'),
    ];
    const catalog = await backing().registry;
    expect(catalog).toMatchObject([
      { from: 'en', to: 'es', architecture: 'base-memory', record: chosen },
      { from: 'es', to: 'en' },
    ]);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(REGISTRY, {
      credentials: 'omit',
    });
  });

  it('discovers direct and English-pivot pairs without downloading weights', async () => {
    records.push(model('fr', 'en'));
    const instance = backing({ pivotLanguage: 'en' });
    await expect(instance.getModels(PAIR)).resolves.toMatchObject([PAIR]);
    await expect(
      instance.getModels({ from: 'fr', to: 'es' }),
    ).resolves.toMatchObject([{ from: 'fr', to: 'en' }, PAIR]);
    await expect(
      instance.getModels({ from: 'en', to: 'ja' }),
    ).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports a failed registry request', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(backing().registry).rejects.toThrow(
      'Could not load Mozilla model registry (503)',
    );
  });
});

describe('on-demand model packages', () => {
  it('downloads only the selected pair, decompresses its files and reports progress', async () => {
    const progress: number[] = [];
    const instance = backing({
      onDownloadProgress: ({ fraction }) => progress.push(fraction),
    });
    await expect(instance.isPairCached('en', 'es')).resolves.toBe(false);
    const buffers = await instance.getTranslationModel(PAIR);
    const decoder = new TextDecoder();
    expect(decoder.decode(buffers.model)).toBe('en-es/model.gz');
    expect(decoder.decode(buffers.shortlist)).toBe('en-es/shortlist.gz');
    expect(buffers.vocabs.map((data) => decoder.decode(data))).toEqual([
      'en-es/vocab.gz',
    ]);
    expect(buffers.config).toEqual({});
    expect(fetchMock.mock.calls.map(([url]) => url).sort()).toEqual(
      [
        REGISTRY,
        `${ORIGIN}/mozilla-models/en-es/model.gz`,
        `${ORIGIN}/mozilla-models/en-es/shortlist.gz`,
        `${ORIGIN}/mozilla-models/en-es/vocab.gz`,
      ].sort(),
    );
    expect(progress.at(-1)).toBe(1);
    expect(progress.every((value) => value >= 0 && value <= 1)).toBe(true);
    expect(progress).toEqual([...progress].sort((left, right) => left - right));
    await expect(instance.isPairCached('en', 'fr')).resolves.toBe(false);
  });

  it('reuses compressed Cache Storage across instances and requires every file to be cached', async () => {
    await backing().getTranslationModel(PAIR);
    fetchMock.mockClear();
    const next = backing();
    await expect(next.isPairCached('en', 'es')).resolves.toBe(true);
    await next.getTranslationModel(PAIR);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(REGISTRY, {
      credentials: 'omit',
    });
    expect(openCache).toHaveBeenCalledWith('scribear-bergamot-models-v1');
    cacheEntries.delete(`${ORIGIN}/mozilla-models/en-es/vocab.gz`);
    await expect(next.isPairCached('en', 'es')).resolves.toBe(false);
    await expect(next.isPairCached('en', 'ja')).resolves.toBe(false);
  });

  it('loads separate source/target vocabularies and optional quality weights', async () => {
    const record = model();
    delete record.files.vocab;
    record.files.srcVocab = artifact('en-es/source.gz');
    record.files.trgVocab = artifact('en-es/target.gz');
    record.files.qualityModel = artifact('en-es/quality.gz');
    records = [record];
    const buffers = await backing().getTranslationModel(PAIR);
    const decoder = new TextDecoder();
    expect(buffers.vocabs.map((data) => decoder.decode(data))).toEqual([
      'en-es/source.gz',
      'en-es/target.gz',
    ]);
    expect(decoder.decode(buffers.qualityModel)).toBe('en-es/quality.gz');
    expect(buffers.config).toEqual({ 'skip-cost': false });
  });

  it.each(['blocked storage', 'full storage'])(
    'continues translating with %s',
    async (failure) => {
      if (failure === 'blocked storage')
        openCache.mockRejectedValue(new Error('Storage denied'));
      else cache.put.mockRejectedValue(new Error('Quota exceeded'));
      const instance = backing();
      const buffers = await instance.getTranslationModel(PAIR);
      expect(new TextDecoder().decode(buffers.model)).toBe('en-es/model.gz');
      await expect(instance.isPairCached('en', 'es')).resolves.toBe(false);
    },
  );

  it('rejects and evicts a cached weight with a bad checksum, allowing a clean retry', async () => {
    await backing().getTranslationModel(PAIR);
    const url = `${ORIGIN}/mozilla-models/en-es/model.gz`;
    cacheEntries.set(
      url,
      new Response(new Uint8Array(gzipSync('corrupt weights'))),
    );
    const next = backing();
    await expect(next.getTranslationModel(PAIR)).rejects.toThrow(
      'Checksum mismatch for en → es',
    );
    expect(cache.delete).toHaveBeenCalledWith(url);
    expect(cacheEntries.has(url)).toBe(false);
    await expect(next.getTranslationModel(PAIR)).resolves.toHaveProperty(
      'model',
    );
  });

  it('rejects failed downloads without caching an HTTP error as model data', async () => {
    const instance = backing();
    await instance.registry;
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));
    await expect(instance.getTranslationModel(PAIR)).rejects.toThrow(
      'Could not download translation model (503)',
    );
    expect(cache.put).not.toHaveBeenCalled();
  });

  it('passes cancellation to every file request and does not cache aborted downloads', async () => {
    const instance = backing();
    await instance.registry;
    fetchMock.mockClear();
    const controller = new AbortController();
    controller.abort();
    await expect(
      instance.getTranslationModel(PAIR, { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const [, options] of fetchMock.mock.calls) {
      expect(options).toEqual({
        credentials: 'omit',
        signal: controller.signal,
      });
    }
    expect(cache.put).not.toHaveBeenCalled();
  });

  it('rejects unsupported pairs and incomplete vocabularies before downloading', async () => {
    delete records[0]!.files.vocab;
    const instance = backing();
    await expect(
      instance.getTranslationModel({ from: 'en', to: 'ja' }),
    ).rejects.toThrow('No released Mozilla model');
    await expect(instance.getTranslationModel(PAIR)).rejects.toThrow(
      'no usable vocabulary',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Bergamot Worker transport', () => {
  it('initializes with cloneable options and matches out-of-order replies to their callers', async () => {
    const instance = backing({
      cacheSize: 4096,
      onerror: vi.fn(),
      onDownloadProgress: vi.fn(),
    });
    await instance.registry;
    const loading = instance.loadWorker();
    const worker = FakeWorker.instances[0]!;
    expect(worker.url).toBe('/client/bergamot/translator-worker.js');
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith({
      id: 1,
      name: 'initialize',
      args: [{ cacheSize: 4096, useNativeIntGemm: false }],
    });
    worker.reply({ id: 1, result: undefined });
    const handle = await loading;
    expect(handle.exports['then']).toBeUndefined();
    const first = handle.exports['translate']!('first');
    const second = handle.exports['translate']!('second');
    worker.reply({ id: 999, result: 'unknown reply' });
    worker.reply({ id: 3, result: 'segundo' });
    worker.reply({ id: 2, result: 'primero' });
    await expect(Promise.all([first, second])).resolves.toEqual([
      'primero',
      'segundo',
    ]);
  });

  it('terminates a worker whose initialization fails and reports its error', async () => {
    const instance = backing();
    await instance.registry;
    const loading = instance.loadWorker();
    const worker = FakeWorker.instances[0]!;
    worker.reply({
      id: 1,
      error: { message: 'WASM failed to load', stack: 'worker stack' },
    });
    await expect(loading).rejects.toMatchObject({
      message: 'WASM failed to load',
      stack: 'worker stack',
    });
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });

  it('rejects every pending call when the worker crashes', async () => {
    const onerror = vi.fn();
    const instance = backing({ onerror });
    await instance.registry;
    const loading = instance.loadWorker();
    const worker = FakeWorker.instances[0]!;
    worker.reply({ id: 1 });
    const handle = await loading;
    const calls = [
      handle.exports['translate']!('one'),
      handle.exports['translate']!('two'),
    ];
    const error = new Error('Worker crashed');
    worker.fail(error);
    await expect(Promise.allSettled(calls)).resolves.toEqual([
      { status: 'rejected', reason: error },
      { status: 'rejected', reason: error },
    ]);
    expect(onerror).toHaveBeenCalledExactlyOnceWith(error);
  });
});
