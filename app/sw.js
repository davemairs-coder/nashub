// NAS Hub Service Worker
const CACHE_VERSION = "5.0.7";
const scope = self.registration.scope;
const scoped = path => new URL(path, scope).href;
const prefix = "nashub-" + encodeURIComponent(scope) + "-v";
const CACHE_NAME = prefix + CACHE_VERSION;
const index = scoped("index.html");
const isApp = url => [scope,index].includes(url.split(/[?#]/)[0]);
const SHELL = ["manifest.json","icon192.png","icon512.png"];
const LOGOS = ["logos/actual.svg", "logos/adguard.svg", "logos/audiobookshelf.svg", "logos/bazarr.svg", "logos/calibre.svg", "logos/docker.svg", "logos/emby.svg", "logos/filebrowser.svg", "logos/firefly.svg", "logos/frigate.svg", "logos/gitea.svg", "logos/gitlab.svg", "logos/glinet.svg", "logos/grafana.svg", "logos/homeassistant.svg", "logos/homebox.svg", "logos/immich.svg", "logos/jellyfin.svg", "logos/jellyseerr.svg", "logos/lidarr.svg", "logos/mealie.svg", "logos/navidrome.svg", "logos/nextcloud.svg", "logos/nginxpm.svg", "logos/nodered.svg", "logos/openwrt.svg", "logos/overseerr.svg", "logos/paperless.svg", "logos/photoprism.svg", "logos/pihole.svg", "logos/plex.svg", "logos/portainer.svg", "logos/prowlarr.svg", "logos/proxmox.svg", "logos/qbittorrent.svg", "logos/radarr.svg", "logos/readarr.svg", "logos/sabnzbd.svg", "logos/sonarr.svg", "logos/syncthing.svg", "logos/synology.svg", "logos/tailscale.svg", "logos/tautulli.svg", "logos/traefik.svg", "logos/transmission.svg", "logos/truenas.svg", "logos/unifi.svg", "logos/unraid.svg", "logos/uptime-kuma.svg", "logos/vaultwarden.svg", "logos/wireguard.svg"];
const FONTS = ["fonts/ibm-plex-mono-latin-400-normal.woff2", "fonts/ibm-plex-mono-latin-500-normal.woff2", "fonts/instrument-sans-latin-400-normal.woff2", "fonts/instrument-sans-latin-500-normal.woff2", "fonts/instrument-sans-latin-600-normal.woff2", "fonts/instrument-sans-latin-700-normal.woff2", "fonts/syne-latin-700-normal.woff2"];

const assets = [...SHELL,...FONTS,...LOGOS].map(scoped);
async function appPage(response) {
  if (!response.ok || response.redirected || response.status !== 200 ||
      !/^text\/html\b/i.test(response.headers.get("Content-Type") || "")) return false;
  const html = await response.clone().text();
  return html.includes("<title>NAS Hub</title>") && html.includes("const APP_VERSION=") && /<\/html>\s*$/i.test(html);
}

// Wait for a complete page before replacing the previous installation.
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const page = await fetch(scope,{cache:"reload",redirect:"error"});
    if (!await appPage(page)) throw Error("Missing NAS Hub page");
    const cache = await caches.open(CACHE_NAME);
    await cache.put(index,page);
    await Promise.all(assets.map(url => cache.add(url).catch(() => {})));
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => (k.startsWith(prefix) && k !== CACHE_NAME) ||
          /^nashub-v[0-9]+(?:\.[0-9]+)*$/.test(k)).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Allow the page to tell a waiting SW to take over immediately
self.addEventListener("message", event => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (request.mode === "navigate" && isApp(request.url)) {
    event.respondWith((async () => {
      let response;
      try {
        response = await fetch(request);
        if (await appPage(response)) {
          try { await (await caches.open(CACHE_NAME)).put(index,response.clone()); } catch {}
          return response;
        }
      } catch {}
      try {
        const saved = await (await caches.open(CACHE_NAME)).match(index);
        if (saved) return saved;
      } catch {}
      return response || new Response("Open NAS Hub online once before using it offline.",{status:503});
    })());
  } else if (assets.includes(request.url)) {
    event.respondWith((async () => {
      try {
        const saved = await (await caches.open(CACHE_NAME)).match(request);
        if (saved) return saved;
      } catch {}
      return fetch(request);
    })());
  }
});

// ── Down alerts ─────────────────────────────────────────────────────────────
// The worker sends these while the app is closed and the phone is asleep, which
// is the only time they are worth anything.
self.addEventListener("push", event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { title: "NAS Hub", body: "Something changed on your NAS." }; }
  const title = d.title || "NAS Hub";
  event.waitUntil(self.registration.showNotification(title, {
    body: d.body || "",
    // Same tag replaces the previous one rather than stacking, so a pool that
    // reminds you daily leaves one notification, not seven.
    tag: d.tag || d.kind || "nashub",
    renotify: true,
    requireInteraction: !!d.critical,
    icon: scoped("icon192.png"),
    badge: scoped("icon192.png"),
    data: { kind: d.kind || "", url: d.kind === "pool" ? scoped("?go=truenas") : scope }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = event.notification.data?.kind === "pool" ? scoped("?go=truenas") : scope;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // Focus the app if it is already open rather than stacking another copy.
    for (const c of all) {
      if (isApp(c.url)) {
        await c.focus();
        if ("navigate" in c && target !== scope) { try { await c.navigate(target); } catch (e) {} }
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

// iOS in particular can rotate a subscription without telling the app. Re-send
// it so alerts do not quietly stop working.
self.addEventListener("pushsubscriptionchange", event => {
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) if (isApp(c.url)) c.postMessage({ type: "PUSH_SUB_CHANGED" });
  })());
});
