/* Registers the offline service worker. Loaded in document order after app.js. */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", {updateViaCache:"none"})
      .then(registration => registration.update().catch(() => {}))
      .catch(() => statusText("Sin conexión: abre la app una vez con internet para prepararla."));
  });
}
