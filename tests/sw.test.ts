// @vitest-environment node
// ADR-026 §4, R1–R6: el ciclo de vida de public/sw.js, evaluado con node:vm sobre un `self` falso con Cache Storage y fetch
// simulados. Instalación (solo la página offline, en el namespace propio, validada), actualización (una versión nueva
// borra la anterior y nada más), baja (scripts/pwa/sw-baja.js borra sus cachés y se da de baja), rutas excluidas y
// recuperación (con red, la respuesta de la red tal cual y sin copiarla; sin red, la página offline). Más comprobaciones
// estáticas: sin IndexedDB, localStorage ni postMessage, y una sola escritura en Cache Storage. R5 (enmienda 2, 20 dic 2026):
// la precarga de navegación se habilita al activar y toda navegación del mismo origen usa `preloadResponse`.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

const ORIGIN = "https://juntia.test";
const SW = readFileSync("public/sw.js", "utf8");
const KILL = readFileSync("scripts/pwa/sw-baja.js", "utf8");
const VERSION = SW.match(/const VERSION = "([0-9a-f]+)";/)![1];
const CURRENT = `juntia-offline-${VERSION}`;
const OFFLINE_HTML = "<!doctype html><title>Sin conexión</title>";

type FakeResponseInit = { status?: number; type?: string; url?: string; redirected?: boolean; contentType?: string; body?: string };
/** Una Response con `type`, `url` y `redirected` de verdad (en Node, una Response construida no los tiene). */
function fakeResponse({ status = 200, type = "basic", url = `${ORIGIN}/offline.html`, redirected = false, contentType = "text/html; charset=utf-8", body = OFFLINE_HTML }: FakeResponseInit = {}) {
  const response = new Response(status === 0 ? null : body, { status: status === 0 ? 200 : status, headers: { "content-type": contentType } });
  Object.defineProperties(response, { type: { value: type }, url: { value: url }, redirected: { value: redirected }, ...(status === 0 ? { status: { value: 0 } } : {}) });
  return response;
}

type Entry = { url: string; response: Response };
/** Cache Storage en memoria, compartido entre versiones del service worker (como en el navegador). */
function fakeCaches(initial: string[] = []) {
  const store = new Map<string, Entry[]>(initial.map((name) => [name, [{ url: `${ORIGIN}/algo`, response: new Response("otro") }]]));
  const writes: { cache: string; url: string }[] = [];
  const keyOf = (request: string | Request) => new URL(typeof request === "string" ? request : request.url, ORIGIN).href;
  const cacheObject = (name: string) => ({
    put: async (request: string | Request, response: Response) => {
      writes.push({ cache: name, url: keyOf(request) });
      const entries = store.get(name)!.filter((entry) => entry.url !== keyOf(request));
      store.set(name, [...entries, { url: keyOf(request), response }]);
    },
    add: async () => { throw new Error("cache.add no se usa"); },
    addAll: async () => { throw new Error("cache.addAll no se usa"); },
    match: async (request: string | Request) => store.get(name)!.find((entry) => entry.url === keyOf(request))?.response.clone(),
  });
  const caches = {
    open: vi.fn(async (name: string) => {
      if (!store.has(name)) store.set(name, []);
      return cacheObject(name);
    }),
    keys: async () => [...store.keys()],
    delete: async (name: string) => store.delete(name),
    has: async (name: string) => store.has(name),
    // Como el navegador: con cacheName, solo en esa caché; si no existe, undefined (sin crearla).
    match: async (request: string | Request, options?: { cacheName?: string }) => {
      const names = options?.cacheName ? [options.cacheName] : [...store.keys()];
      for (const name of names) {
        const hit = store.get(name)?.find((entry) => entry.url === keyOf(request));
        if (hit) return hit.response.clone();
      }
      return undefined;
    },
  };
  const snapshot = () => Object.fromEntries([...store].map(([name, entries]) => [name, entries.map((entry) => new URL(entry.url).pathname)]));
  return { caches, writes, snapshot, store };
}

type Caches = ReturnType<typeof fakeCaches>;
type Listener = (event: unknown) => void;

/** Evalúa un service worker sobre un `self` falso. `fetch` es el de la red simulada. */
type PreloadSupport = "absent" | "supported" | "rejects";
function loadWorker(source: string, caches: Caches, fetchImpl: (request: Request) => Promise<Response>, preload: PreloadSupport = "absent") {
  const navigationPreload = { enable: vi.fn(async () => { if (preload === "rejects") throw new Error("InvalidStateError"); }) };
  const listeners: Record<string, Listener> = {};
  const self = {
    location: new URL(`${ORIGIN}/sw.js`),
    addEventListener: (type: string, listener: Listener) => { listeners[type] = listener; },
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
    registration: { unregister: vi.fn(async () => true), ...(preload === "absent" ? {} : { navigationPreload }) },
  };
  // Request de la red: en el service worker, una URL relativa se resuelve contra su origen.
  class SwRequest extends Request {
    constructor(input: string | Request, init?: RequestInit) {
      super(typeof input === "string" ? new URL(input, ORIGIN).href : input, init);
    }
  }
  const fetchSpy = vi.fn(fetchImpl);
  vm.runInNewContext(source, { self, caches: caches.caches, fetch: fetchSpy, Request: SwRequest, Response, URL, Promise, Error, decodeURIComponent });
  const extendable = async (type: string) => {
    let pending: Promise<unknown> = Promise.resolve();
    listeners[type]!({ waitUntil: (promise: Promise<unknown>) => { pending = promise; } });
    await pending;
  };
  /** Un evento fetch: devuelve la promesa de respondWith, o null si el service worker no respondió. */
  const fetchEvent = (request: { url: string; method?: string; mode?: string }, preloadResponse?: Promise<Response | undefined>) => {
    let responded: Promise<Response> | null = null;
    listeners.fetch?.({ ...(preloadResponse ? { preloadResponse } : {}), request: { method: "GET", mode: "navigate", ...request, url: new URL(request.url, ORIGIN).href }, respondWith: (response: Promise<Response>) => { responded = Promise.resolve(response); } });
    return responded as Promise<Response> | null;
  };
  return { self, listeners, fetchSpy, navigationPreload, install: () => extendable("install"), activate: () => extendable("activate"), fetchEvent };
}

const offlineFromNetwork = async () => fakeResponse();
const withVersion = (version: string) => SW.replace(/const VERSION = "[0-9a-f]+";/, `const VERSION = "${version}";`);

describe("sw.js · instalación (R1, R4)", () => {
  it("pide /offline.html sin credenciales, sin caché HTTP y sin seguir redirecciones, y guarda solo eso en juntia-offline-<versión>", async () => {
    const caches = fakeCaches();
    const worker = loadWorker(SW, caches, offlineFromNetwork);
    await worker.install();
    expect(worker.fetchSpy).toHaveBeenCalledTimes(1);
    const request = worker.fetchSpy.mock.calls[0][0];
    expect(request.url).toBe(`${ORIGIN}/offline.html`);
    expect(request.credentials).toBe("omit");
    expect(request.cache).toBe("no-store");
    expect(request.redirect).toBe("manual");
    expect(request.mode).toBe("same-origin");
    expect(caches.snapshot()).toEqual({ [CURRENT]: ["/offline.html"] });
    expect(caches.writes).toEqual([{ cache: CURRENT, url: `${ORIGIN}/offline.html` }]);
    expect(worker.self.skipWaiting).toHaveBeenCalled();
  });

  it.each<[string, FakeResponseInit]>([
    ["una redirección (opaca con redirect: manual)", { type: "opaqueredirect", status: 0, url: `${ORIGIN}/offline.html` }],
    ["una respuesta redirigida", { redirected: true, url: `${ORIGIN}/entrar` }],
    ["un 404", { status: 404 }],
    ["un 500", { status: 500 }],
    ["otro origen", { url: "https://otro.test/offline.html" }],
    ["otra ruta", { url: `${ORIGIN}/entrar` }],
    ["JSON en vez de HTML", { contentType: "application/json" }],
    ["sin tipo", { contentType: "" }],
    ["una respuesta opaca", { type: "opaque", status: 0 }],
  ])("si la respuesta no es la esperada (%s), la instalación falla y no se escribe nada", async (_name, init) => {
    const caches = fakeCaches();
    const worker = loadWorker(SW, caches, async () => fakeResponse(init));
    await expect(worker.install()).rejects.toThrow();
    expect(caches.writes).toEqual([]);
    expect(caches.snapshot()).toEqual({});
    expect(worker.self.skipWaiting).not.toHaveBeenCalled();
  });

  it("sin red durante la instalación, falla sin escribir nada (el service worker anterior, si hay, sigue)", async () => {
    const caches = fakeCaches();
    const worker = loadWorker(SW, caches, async () => { throw new TypeError("Failed to fetch"); });
    await expect(worker.install()).rejects.toThrow();
    expect(caches.snapshot()).toEqual({});
  });
});

describe("sw.js · activación y actualización (R1, R6)", () => {
  it("activate borra solo las juntia-offline-* de otra versión; las demás cachés del origen no se tocan", async () => {
    const caches = fakeCaches(["juntia-offline-viejo", "juntia-offline-000000000001", "otra-app", "juntia-datos", "next-cache"]);
    const worker = loadWorker(SW, caches, offlineFromNetwork);
    await worker.install();
    await worker.activate();
    expect(Object.keys(caches.snapshot()).sort()).toEqual([CURRENT, "juntia-datos", "next-cache", "otra-app"].sort());
    expect(worker.self.clients.claim).toHaveBeenCalled();
  });

  it("una versión nueva instala su caché y, al activarse, borra la anterior y nada más", async () => {
    const caches = fakeCaches(["otra-app"]);
    const v1 = loadWorker(withVersion("aaaaaaaaaaaa"), caches, offlineFromNetwork);
    await v1.install();
    await v1.activate();
    expect(Object.keys(caches.snapshot()).sort()).toEqual(["juntia-offline-aaaaaaaaaaaa", "otra-app"]);
    const v2 = loadWorker(withVersion("bbbbbbbbbbbb"), caches, offlineFromNetwork);
    await v2.install();
    expect(Object.keys(caches.snapshot()).sort()).toEqual(["juntia-offline-aaaaaaaaaaaa", "juntia-offline-bbbbbbbbbbbb", "otra-app"]);
    await v2.activate();
    expect(caches.snapshot()).toEqual({ "juntia-offline-bbbbbbbbbbbb": ["/offline.html"], "otra-app": ["/algo"] });
  });
});

describe("sw.js · qué intercepta (R2, R3)", () => {
  const installed = async (network: (request: Request) => Promise<Response>) => {
    const caches = fakeCaches();
    let online = true;
    const worker = loadWorker(SW, caches, async (request) => (online ? (new URL(request.url).pathname === "/offline.html" ? fakeResponse() : network(request)) : Promise.reject(new TypeError("Failed to fetch"))));
    await worker.install();
    await worker.activate();
    worker.fetchSpy.mockClear();
    return { worker, caches, goOffline: () => { online = false; }, goOnline: () => { online = true; } };
  };

  it("no responde a lo que no es una navegación GET del mismo origen: el navegador la atiende directamente", async () => {
    const { worker } = await installed(async () => new Response("red"));
    const ignored = [
      { url: "/", method: "POST" }, // acciones de servidor
      { url: "/", method: "HEAD" },
      { url: "/?_rsc=abc", mode: "cors" }, // peticiones RSC
      { url: "/actividad", mode: "same-origin" }, // fetch del cliente
      { url: "/_next/static/chunks/app.js", mode: "no-cors" },
      { url: "/pwa/icon-192.png", mode: "no-cors" },
      { url: "/manifest.webmanifest", mode: "cors" },
      { url: "https://otro.test/", mode: "navigate" },
      { url: "https://fonts.gstatic.com/x.woff2", mode: "cors" },
    ];
    for (const request of ignored) expect(worker.fetchEvent(request), JSON.stringify(request)).toBeNull();
    expect(worker.fetchSpy).not.toHaveBeenCalled();
  });

  it("excluye /auth, /api, /interno, /invitacion y /nueva-contrasena, en su forma exacta y con subrutas, por segmento", async () => {
    const { worker } = await installed(async () => new Response("red"));
    const excluded = [
      "/auth", "/auth/", "/auth/confirm", "/auth/confirm?code=abc&next=/nueva-contrasena", "/api", "/api/export", "/api/export?formato=csv",
      "/api/planes/activos", "/api/planes/gasto/123", "/interno", "/interno/primitivos", "/invitacion", "/invitacion?token=abc",
      "/invitacion/abc", "/nueva-contrasena", "/nueva-contrasena/", "/AUTH/confirm", "/%61uth/confirm", "/Api/export",
      // Primer segmento no vacío, decodificado y cortado en su primera barra (pre-revisión del gestor, BAJO 1).
      // Con el origen delante: una URL relativa que empieza por `//` sería de otro host.
      `${ORIGIN}//auth/confirm`, "/auth%2Fconfirm", "/auth%2fconfirm?code=abc", `${ORIGIN}///api/export`, "/api%2Fexport",
    ];
    // R3 con R5: una ruta excluida pasa la respuesta de la red (la precarga o, sin ella, la red) y nunca la página offline.
    for (const url of excluded) {
      const preloaded = new Response("precarga");
      expect(await worker.fetchEvent({ url }, Promise.resolve(preloaded)), url).toBe(preloaded);
      expect(await (await worker.fetchEvent({ url }))!.text(), url).toBe("red");
    }
    // Comparación por segmento, no por prefijo de texto: estas sí se atienden.
    for (const url of ["/", "/authx", "/apiario", "/internos", "/invitaciones", "/cuenta", "/entrar", "/recuperar", "/plan/creditos", "/cuenta/auth", `${ORIGIN}//cuenta`, "/cuenta%2Fauth"]) {
      expect(worker.fetchEvent({ url }), url).not.toBeNull();
    }
  });

  it("con red, devuelve la respuesta de la red tal cual (también un error o una redirección) y no escribe en Cache Storage", async () => {
    const responses = { "/": new Response("<p>Inicio</p>"), "/cuenta": new Response("error", { status: 500 }), "/plan": Response.redirect(`${ORIGIN}/entrar`, 307) };
    const { worker, caches } = await installed(async (request) => responses[new URL(request.url).pathname as keyof typeof responses]);
    const writesBefore = caches.writes.length;
    for (const [path, expected] of Object.entries(responses)) expect(await worker.fetchEvent({ url: path })).toBe(expected);
    expect(caches.writes.length).toBe(writesBefore);
    expect(caches.snapshot()).toEqual({ [CURRENT]: ["/offline.html"] });
    // La petición de red es la misma del navegador: el service worker no cambia credenciales ni cabeceras.
    expect(worker.fetchSpy.mock.calls.every(([request]) => typeof request === "object" && "mode" in request && request.mode === "navigate")).toBe(true);
  });

  it("sin red, una navegación recibe la página offline; con red de nuevo, la misma URL vuelve a la red (recuperación, R6)", async () => {
    // El MISMO worker instalado: sin red, la página offline; con red de nuevo («Reintentar» repite la navegación), la red.
    const { worker, caches, goOffline, goOnline } = await installed(async () => new Response("<p>Actividad</p>"));
    goOffline();
    const offline = await worker.fetchEvent({ url: "/actividad?mes=2026-10" });
    expect(await offline!.text()).toBe(OFFLINE_HTML);
    goOnline();
    expect(await (await worker.fetchEvent({ url: "/actividad?mes=2026-10" }))!.text()).toBe("<p>Actividad</p>");
    expect(caches.snapshot()).toEqual({ [CURRENT]: ["/offline.html"] });
  });

  it("sin red y sin la página guardada, el error de red del navegador (no inventa contenido)", async () => {
    const worker = loadWorker(SW, fakeCaches(), async () => { throw new TypeError("Failed to fetch"); });
    const response = await worker.fetchEvent({ url: "/" });
    expect(response!.type).toBe("error");
  });
});

// R5, enmienda 2 de ADR-026 (Alejandro, 20 dic 2026: «Precarga en el SW (Recomendado)»). Sin el service worker de por medio,
// la petición de una navegación sale mientras iOS lo despierta, no después.
describe("sw.js · precarga de navegación (R5, enmienda 2)", () => {
  const ready = async (preload: PreloadSupport, network: (request: Request) => Promise<Response> = async () => new Response("red")) => {
    const caches = fakeCaches();
    const worker = loadWorker(SW, caches, async (request) => (new URL(request.url).pathname === "/offline.html" ? fakeResponse() : network(request)), preload);
    await worker.install();
    await worker.activate();
    worker.fetchSpy.mockClear();
    return { worker, caches };
  };

  it("activate la habilita si el navegador la soporta, y toma el control igual", async () => {
    const { worker } = await ready("supported");
    expect(worker.navigationPreload.enable).toHaveBeenCalledTimes(1);
    expect(worker.self.clients.claim).toHaveBeenCalled();
  });

  it("sin soporte, o si el navegador la rechaza, activate termina igual y las navegaciones van a la red", async () => {
    for (const support of ["absent", "rejects"] as const) {
      const { worker } = await ready(support);
      // Con el navegador que la rechaza, se intentó habilitar y el rechazo no tumbó la activación.
      expect(worker.navigationPreload.enable, support).toHaveBeenCalledTimes(support === "rejects" ? 1 : 0);
      expect(worker.self.clients.claim, support).toHaveBeenCalled();
      expect(await (await worker.fetchEvent({ url: "/" }))!.text(), support).toBe("red");
      expect(worker.fetchSpy, support).toHaveBeenCalledTimes(1);
    }
  });

  it("una navegación responde con la precarga, sin una segunda petición y sin escribir en Cache Storage", async () => {
    const { worker, caches } = await ready("supported");
    for (const url of ["/", "/actividad?mes=2026-12", "/entrar", "/plan/creditos"]) {
      const preloaded = new Response(`<p>${url}</p>`);
      expect(await worker.fetchEvent({ url }, Promise.resolve(preloaded)), url).toBe(preloaded);
    }
    // R2 sigue: lo que no es una navegación GET del mismo origen no recibe respuesta del service worker, ni con precarga.
    for (const request of [{ url: "/", method: "POST" }, { url: "/?_rsc=abc", mode: "cors" }, { url: "https://otro.test/", mode: "navigate" }]) {
      expect(worker.fetchEvent(request, Promise.resolve(new Response("x"))), JSON.stringify(request)).toBeNull();
    }
    expect(worker.fetchSpy).not.toHaveBeenCalled();
    expect(caches.snapshot()).toEqual({ [CURRENT]: ["/offline.html"] });
  });

  it("las rutas excluidas también usan la precarga (una sola petición: /auth/confirm no canjea dos veces su código)", async () => {
    const { worker, caches } = await ready("supported");
    for (const url of ["/auth/confirm?code=abc", "/api/export", "/interno", "/invitacion?token=abc", "/nueva-contrasena"]) {
      const preloaded = Response.redirect(`${ORIGIN}/`, 307);
      expect(await worker.fetchEvent({ url }, Promise.resolve(preloaded)), url).toBe(preloaded);
    }
    expect(worker.fetchSpy).not.toHaveBeenCalled();
    expect(caches.snapshot()).toEqual({ [CURRENT]: ["/offline.html"] });
  });

  it("sin red (la precarga falla), la página offline; en una ruta excluida, el error de red, nunca la página offline", async () => {
    const { worker } = await ready("supported", async () => { throw new TypeError("Failed to fetch"); });
    const offline = await worker.fetchEvent({ url: "/" }, Promise.reject(new TypeError("Failed to fetch")));
    expect(await offline!.text()).toBe(OFFLINE_HTML);
    await expect(worker.fetchEvent({ url: "/auth/confirm?code=abc" }, Promise.reject(new TypeError("Failed to fetch")))!).rejects.toThrow();
  });

  // Revisión del PR 215 (NIT 1): una precarga que falla NO se reintenta con la red, aunque la red responda. Si se reintentara
  // (`preloadResponse.catch(() => fetch(...))`), la petición podría llegar dos veces y /auth/confirm canjearía dos veces su código.
  it("si la precarga falla, no hay una segunda petición a la red, ni en una ruta excluida ni en las demás", async () => {
    const { worker } = await ready("supported");
    await expect(worker.fetchEvent({ url: "/auth/confirm?code=abc" }, Promise.reject(new TypeError("Failed to fetch")))!).rejects.toThrow();
    expect(await (await worker.fetchEvent({ url: "/" }, Promise.reject(new TypeError("Failed to fetch"))))!.text()).toBe(OFFLINE_HTML);
    expect(worker.fetchSpy).not.toHaveBeenCalled();
  });

  // Revisión del PR 215 (NIT 2): con la precarga activa pero sin respuesta (`undefined`), exactamente una petición a la red.
  it("una ruta excluida con la precarga sin respuesta va a la red exactamente una vez", async () => {
    const { worker } = await ready("supported");
    expect(await (await worker.fetchEvent({ url: "/auth/confirm?code=abc" }, Promise.resolve(undefined)))!.text()).toBe("red");
    expect(worker.fetchSpy).toHaveBeenCalledTimes(1);
  });
});

describe("sw-baja.js · baja (ADR-026 §2.7, R1, R6)", () => {
  it("se activa enseguida, borra solo sus cachés juntia-offline-*, se da de baja y no atiende ninguna petición", async () => {
    const caches = fakeCaches(["otra-app"]);
    const current = loadWorker(SW, caches, offlineFromNetwork);
    await current.install();
    await current.activate();
    caches.store.set("juntia-offline-viejo", []);
    const kill = loadWorker(KILL, caches, offlineFromNetwork);
    await kill.install();
    expect(kill.self.skipWaiting).toHaveBeenCalled();
    await kill.activate();
    expect(caches.snapshot()).toEqual({ "otra-app": ["/algo"] });
    expect(kill.self.registration.unregister).toHaveBeenCalled();
    expect(kill.listeners.fetch).toBeUndefined();
    expect(kill.fetchSpy).not.toHaveBeenCalled();
  });
});

describe("sw.js · comprobaciones estáticas (R4, R5)", () => {
  const code = SW.replace(/^\s*\/\/.*$/gm, "");

  it("sin IndexedDB, localStorage, postMessage ni importScripts", () => {
    for (const word of ["indexedDB", "localStorage", "sessionStorage", "postMessage", "importScripts", "cache.add", "addAll"]) expect(code, word).not.toContain(word);
  });

  it("una sola escritura en Cache Storage: la de OFFLINE_URL en install", () => {
    expect(code.match(/\.put\(/g)).toHaveLength(1);
    expect(code).toContain("cache.put(OFFLINE_URL, response)");
    expect(code.match(/caches\.open\(/g)).toHaveLength(1);
  });

  it("sw-baja.js no tiene manejador fetch ni escribe en Cache Storage", () => {
    const kill = KILL.replace(/^\s*\/\/.*$/gm, "");
    expect(kill).not.toMatch(/addEventListener\("fetch"|\.put\(|caches\.open\(/);
  });
});
