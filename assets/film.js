/* Boldface film: a silent loop that only loads near the screen, and a full player that only loads on tap. */
(function(){
  var frames = document.querySelectorAll(".film .frame");
  if (!frames.length) return;
  var M = "/media/";
  var conn = navigator.connection || {};
  var phone = matchMedia("(max-width: 900px)").matches || matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
  var lite = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "");
  var calm = document.documentElement.classList.contains("still") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  var STREAM = M + "hls/master.m3u8";
  /* Safari and iPhone play the stream natively; other browsers get a small helper, fetched only when the film is near */
  var native = (function(){ var v = document.createElement("video"); return !!(v.canPlayType && v.canPlayType("application/vnd.apple.mpegurl")); })();
  var hlsLib = null;
  function getHls(){
    if (window.Hls) return Promise.resolve();
    if (!hlsLib) hlsLib = new Promise(function(res, rej){ var s = document.createElement("script"); s.src = "/assets/hls.light.min.js"; s.async = true; s.onload = res; s.onerror = function(){ hlsLib = null; rej(); }; document.head.appendChild(s); });
    return hlsLib;
  }

  /* ---------------- the loop ---------------- */
  frames.forEach(function(fr){
    var loop = fr.querySelector("video.loop");
    var posterSet = false, loaded = false, seen = false;
    function setPoster(){ if (posterSet) return; posterSet = true; var p = fr.getAttribute("data-poster"); if (p) fr.style.backgroundImage = "url(" + p + ")"; }
    function load(){
      if (!loop || loaded || lite || calm) return;
      loaded = true;
      loop.src = M + (phone ? "loop-720.mp4" : "loop-1080.mp4");
      loop.addEventListener("playing", function(){ fr.classList.add("live"); });
    }
    function play(){ if (loaded && seen && !document.hidden && !document.body.classList.contains("filmopen")) { var p = loop.play(); if (p && p.catch) p.catch(function(){}); } }
    function pause(){ if (loop && loaded) loop.pause(); }
    fr._play = play; fr._pause = pause;
    if (!("IntersectionObserver" in window)) { setPoster(); load(); seen = true; play(); return; }
    var near = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) { setPoster(); load(); if (!native) getHls().catch(function(){}); near.disconnect(); } }); }, {rootMargin: "700px 0px"});
    var vis = new IntersectionObserver(function(es){ es.forEach(function(e){ seen = e.isIntersecting; seen ? play() : pause(); }); }, {threshold: 0.2});
    function start(){ near.observe(fr); if (loop) vis.observe(fr); }
    if (document.readyState === "complete") setTimeout(start, 1200); else addEventListener("load", function(){ setTimeout(start, 1200); });
    document.addEventListener("visibilitychange", function(){ document.hidden ? pause() : play(); });
  });

  /* ---------------- the full film ---------------- */
  var modal = null, vid = null, endBox = null, attached = false;
  function attach(){
    if (attached) return Promise.resolve();
    if (native) { vid.src = STREAM; attached = true; return Promise.resolve(); }
    return getHls().then(function(){
      if (attached) return;
      if (!window.Hls || !Hls.isSupported()) { vid.src = STREAM; attached = true; return; }
      var h = new Hls({capLevelToPlayerSize: true, abrEwmaDefaultEstimate: phone ? 2500000 : 6000000, maxBufferLength: 30, startFragPrefetch: true});
      h.on(Hls.Events.ERROR, function(ev, d){ if (!d.fatal) return; if (d.type === Hls.ErrorTypes.NETWORK_ERROR) h.startLoad(); else if (d.type === Hls.ErrorTypes.MEDIA_ERROR) h.recoverMediaError(); });
      h.loadSource(STREAM); h.attachMedia(vid); attached = true;
    });
  }
  function lenis(on){ var l = window.bfLenis; if (l) on ? l.start() : l.stop(); }
  function build(){
    modal = document.createElement("div");
    modal.className = "filmbox";
    modal.setAttribute("data-lenis-prevent", "");
    modal.setAttribute("role", "dialog"); modal.setAttribute("aria-modal", "true"); modal.setAttribute("aria-label", "Boldface, the film");
    modal.innerHTML = '<button class="fx" type="button" aria-label="Close the film"><span></span><span></span></button>' +
      '<div class="fv"><video playsinline controls preload="none" controlslist="nodownload noplaybackrate" disablepictureinpicture></video>' +
      '<div class="fend"><p class="d">your turn.</p><div class="fa"><a class="cta big" target="_blank" rel="noopener">start a conversation</a><button class="ghost again" type="button">watch again</button></div></div></div>';
    document.body.appendChild(modal);
    vid = modal.querySelector("video"); endBox = modal.querySelector(".fend");
    var wa = document.querySelector('a.wafab, a[href*="wa.me"]');
    modal.querySelector(".fend .cta").href = wa ? wa.href : "/contact/";
    modal.querySelector(".fx").addEventListener("click", close);
    modal.addEventListener("click", function(e){ if (e.target === modal) close(); });
    modal.querySelector(".again").addEventListener("click", function(){ modal.classList.remove("ended"); vid.currentTime = 0; vid.play(); });
    vid.addEventListener("ended", function(){ exitFull(); modal.classList.add("ended"); });
    vid.addEventListener("webkitendfullscreen", function(){ if (!vid.ended) close(); });
    document.addEventListener("fullscreenchange", function(){ if (!document.fullscreenElement && phone && modal.classList.contains("on") && !vid.ended) close(); });
    document.addEventListener("keydown", function(e){ if (e.key === "Escape" && modal.classList.contains("on")) close(); });
  }
  function exitFull(){ try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {} }
  function open(e){
    if (e) e.preventDefault();
    if (!modal) build();
    frames.forEach(function(f){ f._pause && f._pause(); });
    document.body.classList.add("filmopen"); lenis(false);
    modal.classList.remove("ended"); modal.classList.add("on");
    vid.muted = false;
    attach().then(function(){
      try { vid.currentTime = 0; } catch (err) {}
      var p = vid.play(); if (p && p.catch) p.catch(function(){});
    }).catch(function(){});
    if (phone) {
      try {
        if (vid.requestFullscreen) vid.requestFullscreen().then(function(){ if (screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(function(){}); }).catch(function(){});
        else if (vid.webkitEnterFullscreen) vid.webkitEnterFullscreen();
      } catch (err) {}
    }
    setTimeout(function(){ modal.querySelector(".fx").focus(); }, 50);
  }
  function close(){
    if (!modal) return;
    vid.pause(); exitFull();
    modal.classList.remove("on", "ended");
    document.body.classList.remove("filmopen"); lenis(true);
    frames.forEach(function(f){ f._play && f._play(); });
  }
  document.querySelectorAll("[data-film]").forEach(function(b){
    b.addEventListener("click", open);
    b.addEventListener("keydown", function(e){ if (e.key === "Enter" || e.key === " ") open(e); });
  });
})();
