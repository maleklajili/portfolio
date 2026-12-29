// Le personnage de BD en 3D : il parle au rythme de la voix, suit la souris et réagit quand on clique dessus.
{
  const toile = document.getElementById('portrait'), section = document.getElementById('moi');
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const audio = document.getElementById('voix'), bouton = document.getElementById('ecouter');
  const phrases = [...document.querySelectorAll('#dit span')].map(s => [...s.children]), titre = section.querySelector('h2');
  let niveau = 0, analyse = null, octets, reperes = null, lu = null, contexte = null;

  // La voix : volume, mots prononcés
  const mesurer = () => {
    let v = 0;
    if (analyse && !audio.paused) { analyse.getByteTimeDomainData(octets); let s = 0; for (const o of octets) s += ((o - 128) / 128) ** 2; v = Math.min(1, Math.sqrt(s / octets.length) * 5); }
    niveau += (v - niveau) * (v > niveau ? .5 : .14);
  };
  const suivre = () => {
    let mot = null;
    if (reperes && !audio.paused) {
      const t = audio.currentTime, k = reperes.debuts.findLastIndex(d => d <= t), fin = reperes.debuts[k + 1] ?? reperes.fin;
      const mots = phrases[k] || [], poids = mots.map(m => m.textContent.length + 2), total = poids.reduce((a, b) => a + b, 0);
      let x = (t - reperes.debuts[k]) / Math.max(.1, (fin - reperes.debuts[k]) * .94) * total;
      for (let i = 0; i < mots.length; i++) { x -= poids[i]; if (x <= 0) { mot = mots[i]; break; } }
    }
    if (mot !== lu) { lu?.classList.remove('lu'); mot?.classList.add('lu'); lu = mot; }
  };
  bouton.addEventListener('click', async () => {
    if (!audio.paused) return audio.pause();
    try {
      if (!contexte) {
        contexte = new AudioContext(); analyse = contexte.createAnalyser(); analyse.fftSize = 512; octets = new Uint8Array(512);
        contexte.createMediaElementSource(audio).connect(analyse); analyse.connect(contexte.destination);
      }
      await contexte.resume();
      reperes ??= await fetch('voix/presentation.json').then(r => r.ok ? r.json() : null).catch(() => null);
      await audio.play();
    } catch { bouton.textContent = "Le son n'a pas pu être lu. Réessayer"; }
  });
  audio.addEventListener('play', () => bouton.textContent = 'Mettre en pause');
  audio.addEventListener('pause', () => { bouton.textContent = audio.ended ? 'Réécouter' : 'Reprendre'; });

  const bulle = document.getElementById('bulle'), BLAGUES = ['Hé, ma toque !', 'Ça compile !', 'Encore un bug ?', 'Sur mon PC, ça marche !', "Oups, j'ai push sur main…"];
  let prochaine = 0, cacher = 0;
  const dire = t => { bulle.textContent = t; bulle.classList.add('oui'); clearTimeout(cacher); cacher = setTimeout(() => bulle.classList.remove('oui'), 2600); };
  // L'éclat de BD derrière le personnage
  section.querySelector('.eclat i').style.clipPath = `polygon(${Array.from({ length: 44 }, (_, i) => { const r = i % 2 ? 39 : i % 4 ? 50 : 46, a = i / 44 * 2 * Math.PI; return `${50 + r * Math.cos(a)}% ${50 + r * Math.sin(a)}%`; })})`;

  const ENCRE = 0x2b0b1e, PEAU = 0xf3bc9b, ROSE = 0xffaecd, BLANC = 0xfbf8ff;
  const lancer = async () => {
    const T = await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.min.js');
    const rendu = new T.WebGLRenderer({ canvas: toile, alpha: true, antialias: true });
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, 1, 60);
    scene.add(new T.AmbientLight(0xf3ecff, 1.05));
    const soleil = new T.DirectionalLight(0xfffaf2, 2.05); soleil.position.set(-3, 5, 6); scene.add(soleil);
    const tons = new T.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, T.RedFormat); tons.minFilter = tons.magFilter = T.NearestFilter; tons.needsUpdate = true;
    const encre = ep => { // le trait noir : la même forme, un peu gonflée, vue de l'intérieur
      const m = new T.MeshBasicMaterial({ color: ENCRE, side: T.BackSide });
      m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${ep.toFixed(3)};`); };
      m.customProgramCacheKey = () => 'encre' + ep; return m;
    };
    const traits = {}, groupe = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const forme = (parent, geo, couleur, [x, y, z] = [0, 0, 0], [a, b, c] = [0, 0, 0], ep = .035, plus = {}) => {
      const m = new T.Mesh(geo, new T.MeshToonMaterial({ color: couleur, gradientMap: tons, ...plus }));
      if (!geo.attributes.normal) geo.computeVertexNormals();
      m.position.set(x, y, z); m.rotation.set(a, b, c); parent.add(m);
      if (ep) m.add(new T.Mesh(geo, traits[ep] ??= encre(ep)));
      return m;
    };
    const boule = (r, sx = 1, sy = 1, sz = 1) => new T.SphereGeometry(r, 40, 28).scale(sx, sy, sz);
    const plat = (geo, couleur) => new T.Mesh(geo, new T.MeshBasicMaterial({ color: couleur, side: T.DoubleSide }));

    const perso = groupe(scene), corps = groupe(perso), tete = groupe(perso, 0, -.95, 0), crane = groupe(tete, 0, .95, 0);
    // Corps : veste blanche, écharpe rose, bras et rapport
    const profil = [[.01, -.95], [.42, -1], [.8, -1.25], [1.08, -1.6], [1.16, -2.2], [1.1, -3.15]].map(p => new T.Vector2(...p));
    forme(corps, new T.LatheGeometry(new T.SplineCurve(profil).getPoints(30), 40).scale(1, 1, .72), 0xfdf3ea, undefined, undefined, .035, { side: T.DoubleSide });
    for (const s of [-1, 1]) {
      const bande = new T.CatmullRomCurve3([[.3, -1.1], [.62, -1.5], [.74, -2.2], [.7, -3.1]].map(([x, y]) => new T.Vector3(s * x, y, 0)));
      forme(corps, new T.TubeGeometry(bande, 24, .25, 14).scale(1, 1, .42), ROSE, [0, 0, .62]);
      const bras = new T.CatmullRomCurve3([[1, -1.62, 0], [1.42, -2.2, .2], [1.28, -2.72, .72], [.78, -2.5, 1.12]].map(([x, y, z]) => new T.Vector3(s * x, y, z)));
      forme(corps, new T.TubeGeometry(bras, 30, .26, 16), 0xfdf3ea); forme(corps, boule(.262), 0xfdf3ea, [s, -1.62, 0], undefined, 0);
      forme(corps, new T.TorusGeometry(.25, .06, 10, 24), 0xffd76a, [s * .84, -2.53, 1.07], [0, s * .95, 0], .02);
      forme(corps, boule(.21, 1, .95, .8), PEAU, [s * .68, -2.42, 1.2]);
      for (let i = 0; i < 3; i++) { forme(corps, new T.CapsuleGeometry(.062, .2, 6, 10), PEAU, [s * .53, -2.28 - i * .14, 1.33], [0, 0, 1.57], .02); forme(corps, boule(.05, 1.3, .8, .6), 0xff5fa8, [s * .4, -2.28 - i * .14, 1.36], undefined, 0); }
    }
    const papier = document.createElement('canvas'); papier.width = 512; papier.height = 640;
    { const g = papier.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 640); g.fillStyle = '#2b0b1e'; g.textAlign = 'center'; g.font = '800 62px Anybody, Arial Black, sans-serif'; g.fillText('Mon rapport', 256, 130, 440); g.font = '700 40px Onest, sans-serif'; g.fillText('0 bug*', 256, 210); g.font = '500 24px Onest, sans-serif'; g.fillText('*ce matin', 256, 250); g.fillStyle = '#ffaecd'; for (let i = 0; i < 6; i++) g.fillRect(80, 310 + i * 48, i % 3 === 2 ? 220 : 352, 18); }
    const encrePapier = new T.CanvasTexture(papier); encrePapier.colorSpace = T.SRGBColorSpace;
    const rapport = groupe(corps, 0, -2.3, 1.18); rapport.rotation.x = -.12;
    { const b = new T.Mesh(new T.BoxGeometry(1.3, 1.62, .07), [0, 1, 2, 3, 4, 5].map(i => new T.MeshBasicMaterial(i === 4 ? { map: encrePapier } : { color: 0xe8dfe4 }))); const c = plat(new T.BoxGeometry(1.38, 1.7, .05), ENCRE); c.position.z = -.03; rapport.add(c, b); }

    // Voile : une coque ouverte sur le visage, puis deux plis autour du cou
    const O = .8, coque = new T.SphereGeometry(1.1, 56, 36, 0, Math.PI * 2, O, Math.PI - O).rotateX(Math.PI / 2).scale(1, 1.1, 1);
    forme(crane, coque, BLANC, undefined, undefined, .035);
    forme(crane, new T.TorusGeometry(1.1 * Math.sin(O), .075, 14, 60).scale(1, 1.1, 1), BLANC, [0, 0, 1.1 * Math.cos(O)]);
    forme(tete, new T.TorusGeometry(.6, .27, 16, 48).scale(1, .86, 1), BLANC, [0, -.05, .1], [1.72, 0, .1]);
    forme(corps, new T.TorusGeometry(.72, .28, 16, 48).scale(1, .8, 1), BLANC, [0, -1.32, .1], [1.8, .12, -.08]);

    // Plis du voile
    for (const [ang, long, r] of [[.5, 1.5, .98], [2.2, 1.3, .98], [3.6, 1.1, 1.0], [5.2, .9, 1.0]]) { const p = plat(new T.TorusGeometry(r, .014, 6, 30, long).scale(1, 1.1, 1), 0xb9a9cb); p.rotation.z = ang; p.position.z = .56; crane.add(p); }

    // Visage
    const X = 1.07, Y = 1.17, Z = .95, surf = (x, y) => Z * Math.sqrt(Math.max(.02, 1 - (x / X) ** 2 - (y / Y) ** 2));
    forme(crane, boule(1, X, Y, Z), PEAU, undefined, undefined, 0);
    forme(crane, boule(.085, 1.1, .85, .9), 0xeba884, [0, -.13, surf(0, -.13) + .02], undefined, .015);
    const yeux = [-1, 1].map(s => {
      const g = groupe(crane, s * .33, .1, surf(.33, .1) - .02); g.rotation.set(-.08, s * .3, 0);
      forme(g, boule(.215, 1, 1.18, .34), BLANC, undefined, undefined, .022);
      const iris = groupe(g, 0, 0, .05); forme(iris, boule(.135, 1, 1.1, .34), 0x7a4323, undefined, undefined, .012);
      const p = plat(boule(.08, 1, 1.1, .4), 0x1b0a08); p.position.z = .03; const l = plat(boule(.04, 1, 1, .4), 0xffffff); l.position.set(-.045, .06, .06); const l2 = plat(boule(.02, 1, 1, .4), 0xffffff); l2.position.set(.05, -.05, .06); iris.add(p, l, l2);
      const cil = plat(new T.TorusGeometry(.225, .032, 8, 28, Math.PI * .92).scale(1, 1.17, 1), ENCRE); cil.rotation.z = Math.PI * .04; cil.position.z = .04; g.add(cil);
      for (const [a, d] of [[.32, .3], [.62, .32]]) { const t = plat(new T.CapsuleGeometry(.018, .09, 4, 8), ENCRE), an = s > 0 ? a : Math.PI - a; t.position.set(Math.cos(an) * .27, Math.sin(an) * .31, .04); t.rotation.z = an - Math.PI / 2; g.add(t); }
      const sourcil = groupe(crane, s * .35, .5, surf(.35, .5) + .03); sourcil.rotation.set(-.3, s * .35, s * -.1);
      const q = plat(new T.TorusGeometry(.27, .042, 8, 24, 1.5), 0x3a1d1a); q.rotation.z = Math.PI / 2 - .75; q.position.y = -.27; sourcil.add(q);
      return { g, iris, sourcil, s };
    });
    for (const s of [-1, 1]) { const j = new T.CircleGeometry(.135, 28), a = j.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) * 1.15 + s * .53, y = a.getY(i) * .8 - .24; a.setXYZ(i, x, y, surf(x, y) + .012); } crane.add(plat(j, 0xff8fa3)); }
    // Bouche : une grille posée sur le visage, redessinée selon le volume
    const NU = 24, NV = 6, bouche = [[ENCRE, 0, 1, .035, .012], [0x8e1f3c, 0, 1, 0, .02], [BLANC, 0, .36, 0, .028], [0xff7d8f, .68, 1, 0, .026]].map(([c, v0, v1, marge, z]) => { const m = plat(new T.PlaneGeometry(1, 1, NU, NV), c); crane.add(m); return { a: m.geometry.attributes.position, v0, v1, marge, z, m }; });
    const parler = o => {
      const large = .31 - o * .07, haut = .13 + o * .27;
      for (const b of bouche) {
        for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) {
          const u = i / NU * 2 - 1, v = b.v0 + (b.v1 - b.v0) * j / NV, etroit = b.v0 ? .72 : 1, x = u * (large * etroit + b.marge), dessus = -.4 + .09 * u * u + b.marge * .8, prof = (haut + b.marge * 1.7) * Math.sqrt(Math.max(0, 1 - (u * etroit) ** 2));
          const y = dessus - prof * v; b.a.setXYZ(k, x, y, surf(x, y) + b.z);
        }
        b.a.needsUpdate = true;
      }
      bouche[3].m.visible = o > .12;
    };
    parler(0); for (const b of bouche) b.m.frustumCulled = false;

    // Toque, roses, perles et pompon
    const toque = groupe(crane, 0, .62, -.04), plateau = groupe(toque, 0, .52, 0); toque.rotation.x = -.1;
    forme(toque, new T.CylinderGeometry(1.02, 1.1, .56, 48, 1, true), ROSE, [0, .22, 0], undefined, .035, { side: T.DoubleSide });
    forme(plateau, new T.BoxGeometry(2.36, .1, 2.36), ROSE, undefined, [0, Math.PI / 4, 0], 0);
    { const c = plat(new T.BoxGeometry(2.45, .17, 2.45), ENCRE); c.material.side = T.BackSide; c.rotation.y = Math.PI / 4; plateau.add(c); }
    for (let i = 0; i < 11; i++) { const a = (i - 5) * .27, x = Math.sin(a) * 1.08, z = Math.cos(a) * 1.08; forme(toque, boule(.105, 1, .9, 1), i % 2 ? 0xff86b8 : 0xffd3e4, [x, .4, z], undefined, .02); if (i < 10) forme(toque, boule(.035), 0xfffbea, [Math.sin(a + .135) * 1.12, .3, Math.cos(a + .135) * 1.12], undefined, .012); }
    forme(plateau, boule(.1, 1, .7, 1), 0xff4fa0, [0, .08, 0], undefined, .02);
    const PX = 1.3, PZ = .34, cordon = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, .1, 0), new T.Vector3(PX * .5, .09, PZ * .5), new T.Vector3(PX, .06, PZ)]), 12, .028, 8); plateau.add(plat(cordon, 0xff4fa0));
    const pompon = groupe(plateau, PX, .05, PZ);
    { const f = plat(new T.CylinderGeometry(.026, .026, .75, 8), 0xff4fa0); f.position.y = -.37; pompon.add(f); for (let i = 0; i < 3; i++) forme(pompon, boule(.055), 0xffd3e4, [0, -.46 - i * .11, 0], undefined, .014); forme(pompon, boule(.1), 0xff4fa0, [0, -.82, 0], undefined, .025); forme(pompon, new T.CylinderGeometry(.09, .19, .52, 18), 0xff4fa0, [0, -1.1, 0], undefined, .025); }

    let W, H, mobile;
    const cadrer = () => { W = toile.clientWidth; H = toile.clientHeight; mobile = innerWidth < 861; rendu.setPixelRatio(Math.min(2, devicePixelRatio || 1)); rendu.setSize(W, H, false); camera.aspect = W / H; const d = Math.max(mobile ? 14.6 : 14.4, 9.4 / camera.aspect); camera.position.set(0, .35, d); camera.lookAt(0, mobile ? -.62 : -.95, 0); camera.updateProjectionMatrix(); };

    let hy = calme.matches ? 0 : -6.5, vy = 0, vise = calme.matches ? 0 : -6.5, rx = 0, ry = 0, sx = 0, sy = 0, tour = 0, elan = 0, prise = null, parcouru = 0, id = 0, avant = 0;
    let saut = 0, vs = 0, tq = 0, pa = 0, va = 0, pb = 0, vb = 0, avantY = 0, avantV = 0, clin = 2, ferme = 0, oeil = null, joie = 0, ouvre = 0;
    const dessiner = t => {
      const dt = Math.min(.033, Math.max(.001, (t - avant) / 1000)), s = t / 1000; avant = t; mesurer(); suivre();
      ouvre += (niveau - ouvre) * .6; parler(Math.max(ouvre, joie * .8));
      if (!calme.matches) {
        titre.style.fontStretch = (innerWidth < 861 ? 65 + niveau * 16 : 72 + niveau * 26).toFixed(1) + '%';
        vy += ((vise - hy) * 70 - vy * 8) * dt; hy += vy * dt; // ressort : il jaillit de l'écran
        sx += (rx - sx) * .08; sy += (ry - sy) * .08; joie = Math.max(0, joie - dt * .9);
        if (prise === null) { elan *= Math.exp(-dt * 2); tour += elan * dt; const rond = Math.round(tour / (2 * Math.PI)) * 2 * Math.PI; tour += (rond - tour) * (1 - Math.exp(-dt * 2.6)); }
        if (saut > 0 || vs) { vs -= 15 * dt; saut += vs * dt; if (saut <= 0) { saut = 0; vs = Math.abs(vs) > 1.6 ? -vs * .35 : 0; } }
        tq += (0 - tq) * (saut > 0 ? 0 : 1 - Math.exp(-dt * 8)); if (saut > 0) tq += dt * 7;
        if (saut === 0 && tq > .02) tq = tq % (2 * Math.PI) > Math.PI ? tq % (2 * Math.PI) - 2 * Math.PI : tq % (2 * Math.PI);
        clin -= dt; if (clin < 0) { ferme = 1; oeil = null; clin = 1.8 + Math.random() * 3.2; } ferme = Math.max(0, ferme - dt * (oeil === null ? 6.5 : 1.6));
      }
      const etire = Math.max(-.16, Math.min(.2, vy * .012)); perso.position.y = hy; perso.scale.set(1 - etire * .5, 1 + etire, 1 - etire * .5);
      perso.rotation.y = tour + sx * .16;
      const b = calme.matches ? 0 : 1, ty = sx * .42 + Math.sin(s * .9) * .1 * b, tx = sy * .18 - niveau * .13 + Math.sin(s * 1.7) * .025 * b;
      tete.rotation.set(tx, ty, Math.sin(s * 1.3) * .055 * b + niveau * Math.sin(s * 7) * .07); corps.scale.y = 1 + Math.sin(s * 2) * .006 * b;
      rapport.rotation.z = Math.sin(s * 1.5) * .03 * b;
      toque.position.y = .62 + saut + niveau * .06; toque.rotation.y = tq;
      if (b) { // le pompon balance avec la tête
        const va0 = (ty + tour - avantY) / dt; avantY = ty + tour; const acc = Math.max(-40, Math.min(40, (va0 - avantV) / dt)); avantV = va0;
        va += (-pa * 26 - va * 1.7 + acc * .12) * dt; pa += va * dt; vb += (-pb * 26 - vb * 1.7 + (vs - 0) * .9 + niveau * Math.sin(s * 9) * 7) * dt; pb += vb * dt; pa = Math.max(-.9, Math.min(.9, pa)); pb = Math.max(-.9, Math.min(.9, pb));
        pompon.rotation.set(pa - tx, 0, pb - tete.rotation.z);
      }
      for (const y of yeux) {
        const f = oeil === null || oeil === y.s ? Math.sin(Math.min(1, ferme) * Math.PI) : 0, fin = oeil === null ? f : (oeil === y.s ? Math.min(1, ferme * 3) : 0);
        y.g.scale.y = 1 - fin * .9; y.iris.position.x = sx * .055 + (b ? Math.sin(s * .55) * .012 : 0); y.iris.position.y = -sy * .05; y.sourcil.position.y = .5 + niveau * .07 + joie * .09 - fin * .04;
      }
      rendu.render(scene, camera);
    };
    cadrer();
    const roTaille = new ResizeObserver(() => { cadrer(); dessiner(performance.now()); }); roTaille.observe(toile);
    const boucle = t => { id = requestAnimationFrame(boucle); dessiner(t); };
    const vu = new IntersectionObserver(([e]) => { cancelAnimationFrame(id); id = 0; if (e.isIntersecting) { avant = performance.now(); if (calme.matches) dessiner(avant); id = requestAnimationFrame(boucle); } }); vu.observe(toile);
    let salue = false;
    const pret = new IntersectionObserver(([e]) => { if (calme.matches) return; vise = e.isIntersecting ? 0 : -6.5; if (e.isIntersecting && !salue) { salue = true; setTimeout(() => dire('Salut !'), 1100); } }, { rootMargin: '-45% 0px -45% 0px' }); pret.observe(section);
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const r = toile.getBoundingClientRect(); rx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / innerWidth * 2)); ry = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * .4) / innerHeight * 2)); } }, { passive: true });
    toile.addEventListener('pointerdown', e => { prise = e.clientX; parcouru = 0; elan = 0; toile.setPointerCapture(e.pointerId); });
    toile.addEventListener('pointermove', e => { if (prise === null) return; const d = e.clientX - prise; parcouru += Math.abs(d); tour += d * .011; elan = d * .5; prise = e.clientX; });
    const rire = () => { dire(BLAGUES[prochaine++ % BLAGUES.length]); if (calme.matches) return; vs = 4; saut = .01; joie = 1; ferme = 1; clin = 3; oeil = prochaine % 2 ? 1 : -1; vy += 2.4; vb += 5; };
    toile.addEventListener('pointerup', () => { if (prise !== null && parcouru < 6) rire(); prise = null; });
    toile.addEventListener('pointercancel', () => { prise = null; });
  };
  // Quand on quitte la section, la voix se met en pause
  const sortie = new IntersectionObserver(([e]) => { if (!e.isIntersecting && !audio.paused) audio.pause(); }); sortie.observe(section);
  const proche = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; proche.disconnect(); lancer().catch(err => { console.error(err); toile.remove(); }); }, { rootMargin: '100% 0px' }); proche.observe(section);
}
