/* Static copy of the STC Gradio app (class_1202/demo/app.py): same layout and wording, precomputed runs. */
(function () {
  "use strict";
  var D = window.STC_DATA;
  var $ = function (id) { return document.getElementById(id); };
  var HOWTO = $("status-click").textContent;
  var cur = null;            // selected photo item
  var click = null;          // [x, y] shown on the canvas

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; });
  }
  function md(s) {           // the app's summary markdown: paragraphs and **bold**
    return String(s || "").split(/\n\n+/).filter(Boolean).map(function (p) {
      return "<p>" + esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>") + "</p>";
    }).join("");
  }

  // ---------------------------------------------------------------- radios
  function radios(id, values, value, disabled) {
    var fs = $(id), box = document.createElement("div");
    box.className = "pills";
    values.forEach(function (v) {
      var l = document.createElement("label");
      l.className = "pill" + (disabled ? " off" : "");
      l.dataset.v = v;
      l.innerHTML = '<input type="radio" name="' + id + '" value="' + esc(v) + '"' + (v === value ? " checked" : "") +
        (disabled ? " disabled" : "") + "><span>" + esc(v) + "</span>";
      box.appendChild(l);
    });
    fs.appendChild(box);
    if (!disabled) box.addEventListener("change", markReady);
  }
  function val(id) { var c = document.querySelector('input[name="' + id + '"]:checked'); return c ? c.value : null; }
  radios("heat", D.heats, "x1");
  radios("torch", D.torch, "8 s");
  radios("mask", ["auto", "small", "medium", "large"], "auto", true);

  function markReady() {     // grey out (but keep clickable) heat/torch values with no finished run for this photo
    var h = val("heat"), t = val("torch");
    document.querySelectorAll("#heat .pill").forEach(function (l) {
      var ok = !cur || !!(cur.runs[l.dataset.v + "|" + t] || {}).files;
      l.classList.toggle("nr", !ok);
      l.title = ok ? "" : "Still being computed for this photo at torch " + t;
    });
    document.querySelectorAll("#torch .pill").forEach(function (l) {
      var ok = !cur || !!(cur.runs[h + "|" + l.dataset.v] || {}).files;
      l.classList.toggle("nr", !ok);
      l.title = ok ? "" : "Still being computed for this photo at heat " + h;
    });
  }

  // ---------------------------------------------------------------- gallery
  var grid = $("gallery");
  D.items.forEach(function (it, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "thumb";
    b.dataset.i = i;
    b.title = it.label + (it.kind === "test" ? " (physics only, no trained renderer)" : "");
    b.innerHTML = '<img src="assets/thumbs/' + it.id + '.jpg" alt="' + esc(it.label) + '" loading="lazy" width="240" height="180">' +
      (it.kind === "test" ? '<span class="badge">physics only</span>' : "") + '<span class="cap">' + esc(it.label) + "</span>";
    b.addEventListener("click", function () { pick(i); });
    grid.appendChild(b);
  });

  function setClick(x, y) {
    click = [Math.max(0, Math.min(639, Math.round(x))), Math.max(0, Math.min(479, Math.round(y)))];
    $("cx").value = click[0];
    $("cy").value = click[1];
    var d = $("dot");
    d.style.left = (click[0] / 640 * 100) + "%";
    d.style.top = (click[1] / 480 * 100) + "%";
  }

  function pick(i) {         // on_gallery: photo, mask preview at the paper's click, material, thickness, word
    cur = D.items[i];
    document.querySelectorAll(".thumb").forEach(function (b) { b.classList.toggle("sel", +b.dataset.i === i); });
    $("canvas-empty").hidden = true;
    $("imgwrap").hidden = false;
    $("canvas-img").src = "assets/photos/" + cur.id + ".jpg";
    setClick(cur.click[0], cur.click[1]);
    $("material").innerHTML = "<option>" + esc(cur.material) + "</option>";
    $("word").value = cur.word;
    $("thickness").value = cur.thickness;
    $("status-click").textContent = (cur.kind === "gallery"
      ? "Gallery photo, with the paper's click. Click elsewhere to try another point. "
      : "Test photo, physics only (no trained renderer), with its saved click. Click elsewhere to try another point. ") +
      cur.mask_msg;
    markReady();
  }

  function moved() {
    if (!cur) return;
    var same = click[0] === cur.click[0] && click[1] === cur.click[1];
    $("status-click").textContent = same ? "Back at the photo's precomputed click. " + cur.mask_msg
      : "Your click: (" + click[0] + ", " + click[1] + "). This page cannot compute a new mask or run; Run shows the " +
        "precomputed run at the photo's click (" + cur.click[0] + ", " + cur.click[1] + ").";
  }

  $("canvas-img").addEventListener("click", function (e) {
    var r = e.currentTarget.getBoundingClientRect();
    setClick((e.clientX - r.left) / r.width * 640, (e.clientY - r.top) / r.height * 480);
    moved();
  });
  ["cx", "cy"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      if (!cur) { $(id).value = ""; $("status-click").textContent = "Pick or upload a photo first."; return; }
      setClick(+$("cx").value || 0, +$("cy").value || 0);
      moved();
    });
  });

  // ---------------------------------------------------------------- tabs
  document.querySelectorAll(".tabs").forEach(function (t) {
    var btns = t.querySelectorAll(":scope > .tabnav button");
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        btns.forEach(function (x) { x.classList.toggle("sel", x === b); x.setAttribute("aria-selected", x === b); });
        t.querySelectorAll(":scope > .tabpanel").forEach(function (p) { p.hidden = p.dataset.panel !== b.dataset.tab; });
        t.querySelectorAll(":scope > .tabpanel:not([hidden]) video").forEach(function (v) { v.play().catch(function () {}); });
      });
    });
  });

  // ---------------------------------------------------------------- outputs
  var OUT = {temperature_mp4: "o-tvid", curve: "o-curve", temperature_strip: "o-tstrip", region_strip: "o-rstrip",
             guide_mp4: "o-gvid", stc_mp4: "o-svid"};
  var EMPTY = {};
  Object.keys(OUT).forEach(function (k) {
    var el = $(OUT[k]);
    EMPTY[k] = '<div class="empty">' + (el.dataset.kind === "video"
      ? '<svg class="ic big" viewBox="0 0 24 24"><rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-4v12l-6-4z"/></svg>'
      : '<svg class="ic big" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>') + "</div>";
  });
  function show(files) {
    Object.keys(OUT).forEach(function (k) {
      var el = $(OUT[k]), lab = el.querySelector(".blabel").outerHTML, src = files && files[k];
      if (!src) { el.innerHTML = lab + EMPTY[k]; return; }
      if (el.dataset.kind === "video") {
        el.innerHTML = lab;
        var v = document.createElement("video");
        v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true; v.controls = true;
        v.setAttribute("playsinline", ""); v.setAttribute("muted", ""); v.preload = "auto";
        v.src = src;
        el.appendChild(v);
        if (!el.closest(".tabpanel").hidden) v.play().catch(function () {});
      } else {
        el.innerHTML = lab + '<img class="res" alt="" src="' + src + '">';
      }
    });
  }
  show(null);

  $("run").addEventListener("click", function () {
    var st = $("status");
    if (!cur) { st.innerHTML = "<p>Pick or upload a photo first.</p>"; return; }
    var h = val("heat"), t = val("torch"), r = cur.runs[h + "|" + t];
    if (!r) {
      show(null); $("stc-note").textContent = ""; $("summary").innerHTML = "";
      st.innerHTML = "<p>Heat " + esc(h) + " with the torch on for " + esc(t) + " is still being computed for this photo. " +
        "Try another heat or torch, or come back later.</p>";
      return;
    }
    if (!r.files) {
      show(null); $("stc-note").textContent = ""; $("summary").innerHTML = "";
      st.innerHTML = "<p>" + esc(r.failed) + "</p><p>This is the app's own answer for this photo, click and setting.</p>";
      return;
    }
    var same = click && click[0] === cur.click[0] && click[1] === cur.click[1];
    var extra = r.status.replace(/^Done in \d+ s\.\s*/, "");
    st.innerHTML = "<p>Precomputed. This run took " + r.secs + " s on the CPU." + (extra ? " " + esc(extra) : "") + "</p>" +
      (same ? "" : "<p>Your click differs, so this run shows the photo's precomputed click (" + cur.click[0] + ", " +
        cur.click[1] + ").</p>");
    show(r.files);
    $("stc-note").textContent = r.stc_note;
    $("summary").innerHTML = md(r.summary);
  });
})();
