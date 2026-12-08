// "Show my location" button for Leaflet maps. Off until the visitor presses it.
// Location stays in the browser: nothing is sent or stored.
(function () {
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></g><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>';

  // Own pane above the pins, so the visitor's dot is never hidden under a marker.
  function addLocateControl(map, position) {
    if (!window.L || !map) return null;
    if (!map.getPane("locatePane")) {
      map.createPane("locatePane").style.zIndex = 650;
    }
    var Ctl = L.Control.extend({
      options: { position: position || "topleft" },
      onAdd: function () {
        var wrap = L.DomUtil.create("div", "leaflet-bar leaflet-control locate-ctl");
        var btn = L.DomUtil.create("a", "locate-btn", wrap);
        btn.href = "#";
        btn.setAttribute("role", "button");
        btn.setAttribute("aria-pressed", "false");
        btn.innerHTML = ICON;
        var watchId = null, dot = null, ring = null, firstFix = true, note = null, noteTimer = null;

        function setLabel(on) {
          var t = on ? "Stop showing my location" : "Show my location";
          btn.setAttribute("aria-label", t);
          btn.title = t;
          btn.setAttribute("aria-pressed", on ? "true" : "false");
          btn.classList.toggle("on", on);
        }

        function say(text) {
          if (!note) {
            note = L.DomUtil.create("div", "locate-note");
            note.setAttribute("role", "status");
            map.getContainer().appendChild(note);
          }
          note.textContent = text;
          clearTimeout(noteTimer);
          noteTimer = setTimeout(function () { if (note) note.textContent = ""; }, 6000);
        }

        function clearMarks() {
          if (dot) { dot.remove(); dot = null; }
          if (ring) { ring.remove(); ring = null; }
        }

        function stop() {
          if (watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
          watchId = null;
          clearMarks();
          firstFix = true;
          setLabel(false);
        }

        function onFix(pos) {
          var ll = [pos.coords.latitude, pos.coords.longitude];
          var acc = Math.min(pos.coords.accuracy || 0, 2000);
          if (!ring) {
            ring = L.circle(ll, { pane: "locatePane", radius: acc, weight: 1, color: "#2b6cff", fillColor: "#2b6cff", fillOpacity: .12, interactive: false }).addTo(map);
          } else {
            ring.setLatLng(ll).setRadius(acc);
          }
          if (!dot) {
            dot = L.circleMarker(ll, { pane: "locatePane", radius: 7, color: "#fff", weight: 3, fillColor: "#2b6cff", fillOpacity: 1, interactive: false }).addTo(map);
          } else {
            dot.setLatLng(ll);
          }
          if (firstFix) {
            firstFix = false;
            map.setView(ll, Math.max(map.getZoom(), 14));
          }
        }

        function onError(err) {
          var msg = err && err.code === 1
            ? "Location is blocked for this site. Allow it in your browser settings to use this."
            : "Could not find your location right now.";
          stop();
          say(msg);
        }

        function start() {
          if (!navigator.geolocation) { say("Location is not available in this browser."); return; }
          setLabel(true);
          watchId = navigator.geolocation.watchPosition(onFix, onError, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
        }

        L.DomEvent.on(btn, "click", function (e) {
          L.DomEvent.preventDefault(e);
          L.DomEvent.stopPropagation(e);
          if (watchId === null) start(); else stop();
        });
        L.DomEvent.disableClickPropagation(wrap);
        setLabel(false);
        return wrap;
      }
    });
    var c = new Ctl();
    map.addControl(c);
    return c;
  }

  window.addLocateControl = addLocateControl;
})();
