(function () {
  "use strict";
  var D = window.STC_DATA;
  var byId = {};
  D.items.forEach(function (it) { byId[it.id] = it; });
  var $ = function (id) { return document.getElementById(id); };
  var vids = [$("v-stc"), $("v-temp"), $("v-guide")];
  var FPS = 6;
  var cur = { id: null, heat: null };
  var playing = true;

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text) e.textContent = text;
    return e;
  }

  function thumbs() {
    D.items.forEach(function (it) {
      var b = el("button", { type: "button", "class": "thumb", "data-id": it.id });
      var img = el("img", { src: "assets/thumbs/" + it.id + ".jpg", alt: "", loading: "lazy", width: "240", height: "180" });
      b.appendChild(img);
      b.appendChild(el("span", {}, it.label));
      b.addEventListener("click", function () {
        show(it.id, cur.heat);
        var top = $("viewer").getBoundingClientRect().top;
        if (top > window.innerHeight * 0.5) $("viewer").scrollIntoView({ behavior: "smooth", block: "start" });
      });
      $(it.kind === "gallery" ? "thumbs-gallery" : "thumbs-test").appendChild(b);
    });
  }

  function heats(it) { return Object.keys(it.runs).sort(); }

  function fact(dl, k, v) { dl.appendChild(el("dt", {}, k)); dl.appendChild(el("dd", {}, v)); }

  function show(id, heat) {
    var it = byId[id] || D.items[0];
    var hs = heats(it);
    if (hs.indexOf(heat) < 0) heat = hs.indexOf("x1") >= 0 ? "x1" : hs[0];
    cur = { id: it.id, heat: heat };
    var key = it.runs[heat], r = D.runs[key], base = "assets/runs/" + key + "/";

    document.querySelectorAll(".thumb").forEach(function (t) {
      t.setAttribute("aria-current", t.getAttribute("data-id") === it.id ? "true" : "false");
    });
    document.querySelectorAll(".heat button").forEach(function (b) {
      var h = b.getAttribute("data-heat"), ok = hs.indexOf(h) >= 0;
      b.disabled = !ok;
      b.title = ok ? "" : "not available for this photograph";
      b.setAttribute("aria-checked", h === heat ? "true" : "false");
    });

    $("title").textContent = it.label;
    var tag = $("tag");
    if (it.kind === "test") {
      tag.textContent = "Physics only, no trained renderer";
      tag.className = "tag physics";
    } else {
      tag.textContent = "Solver and trained renderer";
      tag.className = "tag";
    }
    $("mask").src = base + "mask.jpg";
    $("mask").alt = "The photograph of " + it.label + " with the click and the selected object";

    var dl = $("facts");
    dl.textContent = "";
    fact(dl, "Material", it.material);
    fact(dl, "Thickness", it.thickness_mm + " mm");
    fact(dl, "Torch", "on from 1 s to 9 s, heat " + heat);
    fact(dl, "Clip length", r.t_end + " s of simulated time");
    fact(dl, "Hottest surface", r.Tc_max + " °C");
    fact(dl, "Hottest inside", r.Tbody_max + " °C");
    var st = r.stages.map(function (s) { return s[0]; });
    fact(dl, "Changes at the end", st.length ? st.join(", ") : "no visible change");

    var note = $("note");
    if (r.stc) {
      $("fig-stc").hidden = false;
      $("vids").className = "vids";
      note.hidden = true;
      setVid(vids[0], base + "stc.mp4");
    } else {
      vids[0].pause();
      vids[0].removeAttribute("src");
      vids[0].removeAttribute("poster");
      vids[0].load();
      $("fig-stc").hidden = true;
      $("vids").className = "vids two";
      note.hidden = false;
      note.textContent = it.kind === "test"
        ? "Physics only: no trained renderer was run on this photograph. The guide video shows the physics."
        : "No rendered STC video at heat " + heat + " for this photograph, only at x1. The guide video shows the physics.";
    }
    setVid(vids[1], base + "temperature.mp4");
    setVid(vids[2], base + "guide.mp4");
    $("curve").src = base + "curve.webp";
    $("tstrip").src = base + "tstrip.webp";
    $("rstrip").src = base + "rstrip.webp";
    var h = "#" + it.id + "/" + heat;
    if (location.hash !== h) history.replaceState(null, "", h);
    restart();
  }

  function setVid(v, src) {
    v.poster = src.replace(/\.mp4$/, ".jpg");
    v.src = src;
    v.load();
  }

  function live() { return vids.filter(function (v) { return v.getAttribute("src"); }); }

  function restart() {
    live().forEach(function (v) {
      try { v.currentTime = 0; } catch (e) { /* not loaded yet */ }
    });
    if (playing) playAll();
  }

  function playAll() {
    live().forEach(function (v) {
      var p = v.play();
      if (p && p.catch) p.catch(function () { /* autoplay refused; the poster stays */ });
    });
  }

  // keep the panels on the same frame: the temperature video leads, the others follow when they drift
  var last = 0;
  vids[1].addEventListener("timeupdate", function () {
    var t = vids[1].currentTime;
    $("clock").textContent = "frame " + (Math.min(24, Math.floor(t * FPS + 1e-3)) + 1) + " of 25";
    var wrapped = t + 0.05 < last;
    last = t;
    [vids[0], vids[2]].forEach(function (v) {
      if (!v.getAttribute("src") || v.readyState < 2) return;
      if (wrapped || Math.abs(v.currentTime - t) > 0.25) {
        try { v.currentTime = t; } catch (e) { /* ignore */ }
      }
    });
  });

  $("b-play").addEventListener("click", function () {
    playing = !playing;
    this.textContent = playing ? "Pause" : "Play";
    if (playing) playAll(); else live().forEach(function (v) { v.pause(); });
  });
  $("b-restart").addEventListener("click", restart);
  document.querySelectorAll(".heat button").forEach(function (b) {
    b.addEventListener("click", function () { show(cur.id, b.getAttribute("data-heat")); });
  });
  window.addEventListener("hashchange", fromHash);

  function fromHash() {
    var m = location.hash.slice(1).split("/");
    if (m[0] && byId[m[0]]) {
      if (m[0] !== cur.id || m[1] !== cur.heat) show(m[0], m[1]);
    } else if (!cur.id) {
      show(D.items[0].id, "x1");
    }
  }

  thumbs();
  fromHash();
})();
