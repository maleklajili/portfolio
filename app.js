const calme = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const cree = (tag, cls, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (parent) parent.append(n); return n; };

// 1. L'appareil 3D qui change de format à chaque projet
{
  // r : largeur / hauteur, a : arrondi, b : bordure, o : clavier ouvert
  const FORMATS = {
    tel: { r: .475, a: .12, b: .03, o: 0 }, jeu: { r: .575, a: .11, b: .03, o: 0 }, doc: { r: 1.5, a: .04, b: .03, o: 0 },
    large: { r: 1.78, a: .055, b: .025, o: 0 }, pc: { r: 1.7, a: .025, b: .025, o: 1 },
    socle: { r: 1.25, a: .06, b: .03, o: 0, couche: 1 }, // posé à plat, il projette le portrait
  };
  const stage = $('#stage');
  const pan = cree('div', 'pan', stage), ombre = cree('div', 'ombre', stage), dev = cree('div', 'dev', stage);
  const TRANCHES = 9, tranches = Array.from({ length: TRANCHES }, () => cree('div', 'tr', dev));
  const dos = cree('div', 'dos', dev); dos.textContent = 'ML'; dos.setAttribute('aria-hidden', 'true');
  const base = cree('div', 'base', dev), face = cree('div', 'face', dev), verre = cree('div', 'verre', face), reflet = cree('div', 'reflet', face);
  const aide = cree('p', 'aide', stage); aide.textContent = "Faites tourner l'appareil";
  const rail = cree('nav', 'rail', stage); rail.setAttribute('aria-label', 'Projets');

  const vues = $$('.hero, .proj').map((el, i) => {
    const bande = cree('div', 'bande', verre);
    const figs = $$('.shots figure', el), formats = figs.map(f => f.dataset.f);
    const noms = figs.map(f => $('figcaption', f)?.textContent);
    const imgs = figs.map(f => $('img', f));
    bande.append(...imgs);
    if (!figs.length) { formats.push('socle'); cree('div', 'lueur', bande); }
    const v = { el, bande, moi: !figs.length, formats, imgs, droite: el.classList.contains('r'), k: 0, choix: null, boutons: [], cs: getComputedStyle(el) };
    if (i) {
      if (figs.length) {
      const boite = cree('div', 'ecrans'); boite.setAttribute('role', 'group'); boite.setAttribute('aria-label', 'Écrans');
      v.boutons = noms.map((n, k) => { const b = cree('button', '', boite); b.type = 'button'; b.textContent = n; b.onclick = () => { v.choix = k; ecran(v, k); }; return b; });
      $('.shots', el).replaceWith(boite);
      }
      const a = cree('a', v.moi ? 'm' : formats[0] === 'tel' ? '' : 'l', rail); a.href = '#' + el.id;
      a.title = $('h2', el).textContent; a.setAttribute('aria-label', a.title); cree('i', '', a); v.lien = a;
    }
    return v;
  });

  function ecran(v, k) {
    v.k = k;
    v.bande.style.transform = `translateX(${-100 * k}%)`;
    v.imgs.forEach((im, j) => im.setAttribute('aria-hidden', j !== k));
    v.boutons.forEach((b, j) => b.setAttribute('aria-pressed', j === k));
  }
  vues.forEach(v => ecran(v, 0));

  let W, H, mobile, actif = -1, montre = -1, reste = 0, tire = 0, vit = 0, prise = null, sx = 0, sy = 0, px = 0, py = 0;
  const cur = {};
  const mots = $$('.mot'), CRANS = [50, 75, 100, 125, 150];
  let largeurs = null;

  const mesurer = () => {
    W = stage.clientWidth; H = stage.clientHeight; mobile = W <= 860;
    for (const v of vues) { v.haut = v.el.offsetTop + (v.el.offsetParent?.offsetTop || 0); v.h = v.el.offsetHeight; }
    const m = cree('span', '', document.body);
    m.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:800 100px Anybody';
    largeurs = mots.map(w => { m.textContent = w.textContent; return CRANS.map(c => { m.style.fontStretch = c + '%'; return m.getBoundingClientRect().width / 100; }); });
    m.remove();
    const bord = Math.max(W * .03, 20);
    if (mobile) { cur.fs = Math.min((W - 40) / largeurs[0][3], H * .19); }
    else {
      const max = (W - taille('tel')[0]) / 2 - bord - 34;
      cur.fs = Math.min(...largeurs.map(l => max / l[2]), H * .42);
    }
    mots.forEach(w => w.style.fontSize = cur.fs + 'px');
  };

  const taille = nom => {
    const f = FORMATS[nom], maxH = mobile ? H * .345 : H * .72, maxW = nom === 'socle' ? W * (mobile ? .74 : .33) : mobile ? W * .8 : W * (nom === 'pc' ? .39 : .45);
    const h = Math.min(maxH, maxW / f.r) * (f.o && mobile ? .82 : 1);
    return [h * f.r, h];
  };

  // Le nom occupe toujours la place que l'appareil lui laisse
  const etirer = () => {
    const bord = Math.max(W * .03, 20);
    const place = mobile ? (W - 40) * (1 - .3 * Math.min(1, Math.max(0, (cur.w / cur.h - .5) / 1.2))) : (W - cur.w) / 2 - bord - 34;
    mots.forEach((w, i) => {
      const l = largeurs[i], x = place / cur.fs;
      let j = 0; while (j < 3 && x > l[j + 1]) j++;
      const s = CRANS[j] + 25 * (x - l[j]) / (l[j + 1] - l[j]);
      w.style.fontStretch = Math.max(50, Math.min(150, s)).toFixed(1) + '%';
    });
  };

  const activer = i => {
    const sens = i > actif ? 1 : -1, premier = actif < 0;
    actif = i;
    vues.forEach((v, j) => {
      v.el.classList.toggle('on', j === i);
      if (Math.abs(j - i) < 2) v.imgs.forEach(im => im.loading = 'eager');
      if (v.lien) j === i ? v.lien.setAttribute('aria-current', 'true') : v.lien.removeAttribute('aria-current');
    });
    vues[i].choix = null;
    pan.style.backgroundColor = vues[i].cs.getPropertyValue('--fond');
    pan.style.opacity = i && !vues[i].moi ? 1 : 0;
    rail.style.setProperty('--rc', vues[i].cs.getPropertyValue('--ink'));
    rail.style.opacity = i ? 1 : 0; rail.inert = !i; aide.style.opacity = i ? 0 : 1;
    if (premier || calme.matches) { reste = 0; montrer(); }
    else reste = Math.max(-430, Math.min(430, reste + 360 * sens));
  };
  const montrer = () => { montre = actif; vues.forEach((v, j) => v.bande.classList.toggle('vu', j === montre)); };

  // L'accueil passe tout seul d'un format à l'autre
  let prochain = 0;
  const accueil = t => {
    if (!prochain) prochain = t + 2600;
    if (t < prochain || calme.matches || prise) return;
    prochain = t + 3400;
    const v = vues[0]; v.attente = (v.k + 1) % v.formats.length; reste += 360;
  };

  let avant = 0, id = 0;
  const image = t => {
    id = requestAnimationFrame(image);
    const dt = Math.min(.05, (t - avant) / 1000 || .016); avant = t;
    const y = scrollY, milieu = y + H * (mobile ? .55 : .5);
    let i = 0; while (i < vues.length - 1 && vues[i + 1].haut <= milieu) i++;
    if (i !== actif) activer(i);
    const v = vues[i], p = Math.max(0, Math.min(.999, (milieu - v.haut) / v.h));
    if (!i) accueil(t);
    else if (v.choix === null) { const k = Math.floor(p * v.formats.length); if (k !== v.k) ecran(v, k); }

    const vite = calme.matches ? 1 : 1 - Math.exp(-dt * 5.2), doux = calme.matches ? 1 : 1 - Math.exp(-dt * 6);
    reste -= reste * vite; if (Math.abs(reste) < .05) reste = 0;
    if (Math.abs(reste) < 180) { if (montre !== actif) montrer(); if (vues[0].attente != null) { ecran(vues[0], vues[0].attente); vues[0].attente = null; } }

    const nom = i ? v.formats[v.k] : v.formats[v.attente ?? v.k], f = FORMATS[nom], [w, h] = taille(nom), petit = Math.min(w, h);
    const but = {
      w, h, o: f.o, a: f.a * (f.r < 1 ? w : h), b: Math.max(4, f.b * petit * (f.r < 1 ? 1 : .8)),
      x: mobile || !i ? W / 2 : v.droite ? Math.max(W * .05 + w / 2, W * .26) : Math.min(W * .95 - w / 2 - 34, W * .73),
      y: (mobile ? H * (i ? .262 : .37) : i ? H * .52 : Math.max(H * .43, 78 + h / 2)) - f.o * h * .1,
    };
    but.c = f.couche ? 1 : 0;
    if (f.couche) { but.x = mobile ? W / 2 : W * .74; but.y = H * (mobile ? .465 : .85); }
    for (const c in but) cur[c] = cur[c] === undefined ? but[c] : cur[c] + (but[c] - cur[c]) * doux;

    if (!prise) {
      tire += vit * dt; vit *= Math.exp(-dt * 2.2);
      const rond = Math.round((tire + vit * .3) / 360) * 360; tire += (rond - tire) * (1 - Math.exp(-dt * 2.4));
    }
    sx += (px - sx) * doux; sy += (py - sy) * doux;
    const bouge = calme.matches ? 0 : 1, sens = v.droite ? 1 : -1;
    const ry = reste + (tire + (i ? sens * 20 + (p - .5) * 26 * bouge : -14 * bouge) + sx * 12 * bouge) * (1 - cur.c);
    const plat = 1 - cur.c, rx = (cur.o * -4 + 5) * plat + cur.c * 74 - sy * 8 * bouge * plat, flotte = Math.sin(t / 1400) * 7 * bouge, e = Math.max(10, petit * .06) * (1 - cur.o * .45);
    const { w: cw, h: ch } = cur;
    ombre.style.opacity = 1 - cur.c;
    dev.style.width = cw + 'px'; dev.style.height = ch + 'px';
    dev.style.setProperty('--rr', cur.a + 'px'); dev.style.setProperty('--bz', cur.b + 'px');
    dev.style.transform = `translate3d(${cur.x - cw / 2}px,${cur.y - ch / 2 + flotte}px,0) rotateX(${rx}deg) rotateY(${ry}deg)`;
    tranches.forEach((s, j) => s.style.transform = `translateZ(${((j / (TRANCHES - 1)) - .5) * e}px)`);
    face.style.transform = `translateZ(${e / 2 + .6}px)`;
    dos.style.transform = `translateZ(${-e / 2 - .6}px) rotateY(180deg)`;
    base.style.display = cur.o < .03 ? 'none' : '';
    base.style.height = cw * .6 + 'px';
    base.style.transform = `translateZ(${-e / 2}px) rotateX(${76 + (1 - cur.o) * 100}deg)`;
    reflet.style.transform = `translateX(${Math.sin(ry * Math.PI / 180) * 45}%)`;
    ombre.style.transform = `translate(${cur.x}px,${cur.y + ch / 2 + (cur.o ? cw * .16 * cur.o : 0) + (mobile ? 15 : 34)}px) scale(${cw / 330},${mobile ? .5 : 1})`;
    if (!i) etirer();
  };

  dev.addEventListener('pointerdown', e => { prise = { x: e.clientX, d: 0, t: e.timeStamp }; vit = 0; dev.setPointerCapture(e.pointerId); });
  dev.addEventListener('pointermove', e => {
    if (!prise) return;
    const dx = e.clientX - prise.x, dt = Math.max(1, e.timeStamp - prise.t);
    prise.x = e.clientX; prise.t = e.timeStamp; prise.d += Math.abs(dx); tire += dx * .6; vit = dx * .6 / dt * 1000;
  });
  const lacher = e => {
    if (!prise) return;
    if (prise.d < 6 && e.type === 'pointerup' && actif) { const v = vues[actif]; v.choix = (v.k + 1) % v.formats.length; ecran(v, v.choix); }
    vit = Math.max(-1400, Math.min(1400, vit)); prise = null;
  };
  dev.addEventListener('pointerup', lacher); dev.addEventListener('pointercancel', lacher);
  dev.addEventListener('dragstart', e => e.preventDefault());
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; } }, { passive: true });

  mesurer();
  const taillesRO = new ResizeObserver(mesurer); taillesRO.observe($('.secs')); taillesRO.observe(stage);
  document.fonts.load('800 100px Anybody').then(mesurer);
  const visible = new IntersectionObserver(([e]) => { cancelAnimationFrame(id); if (e.isIntersecting) { avant = performance.now(); id = requestAnimationFrame(image); } });
  visible.observe(stage);
}

// 2. La requête qui traverse le serveur
{
  const steps = $('#steps'), arrets = $$('li', steps), notes = $('#notes'), bouton = $('#envoyer');
  const paquet = cree('span', 'paquet', steps); paquet.setAttribute('aria-hidden', 'true');
  let cours = false;
  const envoyer = async () => {
    if (cours) return;
    cours = true; bouton.disabled = true;
    arrets.forEach(a => a.classList.remove('ok', 'act')); notes.classList.add('vide');
    const pos = a => `translate(${a.offsetLeft}px,${a.offsetTop}px)`;
    if (!calme.matches) paquet.style.opacity = 1;
    for (let i = 0; i < arrets.length; i++) {
      if (!calme.matches) await paquet.animate([{ transform: pos(arrets[Math.max(0, i - 1)]) }, { transform: pos(arrets[i]) + ` rotate(${i ? 180 : 0}deg)` }], { duration: i ? 620 : 150, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' }).finished;
      arrets.forEach((a, j) => a.classList.toggle('act', j === i)); arrets[i].classList.add('ok');
      if (!calme.matches) await new Promise(r => setTimeout(r, 260));
    }
    arrets.forEach(a => a.classList.remove('act'));
    paquet.style.opacity = 0; notes.classList.remove('vide');
    cours = false; bouton.disabled = false;
  };
  bouton.addEventListener('click', envoyer);
  arrets.forEach(a => a.classList.add('ok'));
  const vuRoute = new IntersectionObserver(([e]) => { if (e.isIntersecting) { vuRoute.disconnect(); if (!calme.matches) envoyer(); } }, { threshold: .6 });
  vuRoute.observe(steps);
}

// 3. Les compétences tombent, se lancent et se rangent
{
  const boite = $('#boite'), pastilles = $$('span', boite), bouton = $('#chute');
  let deja = false, M = null, moteur = null, corps = [], id = 0, lien = null, minuteur = 0;
  const charger = () => M || (M = new Promise((ok, non) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/matter-js@0.20.0/build/matter.min.js'; s.crossOrigin = 'anonymous'; s.integrity = 'sha384-ZRKYEXtLBVeqs9z1WxyeKutCqnkqolS/r1EUWuoUpG4ZKbnRAIXnHhHdnNuiB6CL';
    s.onload = () => ok(window.Matter); s.onerror = () => { M = null; non(); }; document.head.append(s);
  }));
  const tomber = async () => {
    if (moteur) return true;
    deja = true;
    let X; try { X = await charger(); } catch { return false; }
    if (moteur) return true;
    const w = boite.clientWidth, h = boite.clientHeight, r0 = boite.getBoundingClientRect();
    moteur = X.Engine.create({ gravity: { y: 1.1 } });
    const mur = (x, y, l, k) => X.Bodies.rectangle(x, y, l, k, { isStatic: true, friction: .6 });
    corps = pastilles.map(el => {
      const r = el.getBoundingClientRect(), x = r.left - r0.left + r.width / 2, y = r.top - r0.top + r.height / 2;
      const b = X.Bodies.rectangle(x, y, r.width, r.height, { chamfer: { radius: r.height / 2 - 1 }, restitution: .35, friction: .3, density: .001 });
      X.Body.setAngularVelocity(b, (Math.random() - .5) * .08); X.Body.setVelocity(b, { x: (Math.random() - .5) * 5, y: -Math.random() * 4 });
      return { el, b, x, y };
    });
    X.Composite.add(moteur.world, [mur(w / 2, h + 50, w * 3, 100), mur(-50, h / 2, 100, h * 4), mur(w + 50, h / 2, 100, h * 4), mur(w / 2, -h * .6 - 50, w * 3, 100), ...corps.map(c => c.b)]);
    boite.classList.add('libre'); bouton.textContent = 'Ranger'; bouton.setAttribute('aria-pressed', 'true');
    let avant = performance.now(), reste = 0;
    const pas = t => {
      id = requestAnimationFrame(pas);
      reste = Math.min(50, reste + t - avant); avant = t;
      while (reste >= 16.6) { X.Engine.update(moteur, 16.6); reste -= 16.6; }
      for (const c of corps) c.el.style.transform = `translate(${(c.b.position.x - c.x).toFixed(1)}px,${(c.b.position.y - c.y).toFixed(1)}px) rotate(${c.b.angle.toFixed(3)}rad)`;
    };
    id = requestAnimationFrame(pas);
    return true;
  };
  const ranger = () => {
    clearTimeout(minuteur); cancelAnimationFrame(id); moteur = null; lien = null;
    boite.classList.remove('libre'); bouton.textContent = 'Tout faire tomber'; bouton.setAttribute('aria-pressed', 'false');
    void boite.offsetWidth; pastilles.forEach(p => p.style.transform = '');
  };
  bouton.addEventListener('click', () => { clearTimeout(minuteur); if (moteur) return ranger();
    if (boite.getBoundingClientRect().bottom > innerHeight) boite.scrollIntoView({ block: 'end' });
    tomber(); });
  const point = e => { const r = boite.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  let tenu = 0;
  boite.addEventListener('pointerdown', async e => {
    const el = e.target.closest('span'); if (!el || (e.pointerType === 'touch' && !moteur)) return; // au doigt, on laisse d'abord défiler la page
    clearTimeout(minuteur); tenu = e.pointerId; const p = point(e);
    if (!await tomber() || tenu !== e.pointerId) return;
    const c = corps.find(c => c.el === el);
    lien = window.Matter.Constraint.create({ pointA: p, bodyB: c.b, pointB: { x: p.x - c.b.position.x, y: p.y - c.b.position.y }, length: 0, stiffness: .15, damping: .1 });
    window.Matter.Composite.add(moteur.world, lien);
  });
  addEventListener('pointermove', e => { if (lien && e.pointerId === tenu) lien.pointA = point(e); }, { passive: true });
  const lacher = e => { if (e.pointerId !== tenu) return; tenu = 0; if (lien && moteur) window.Matter.Composite.remove(moteur.world, lien); lien = null; };
  addEventListener('pointerup', lacher); addEventListener('pointercancel', lacher);
  let largeur = innerWidth; addEventListener('resize', () => { if (innerWidth !== largeur) { largeur = innerWidth; if (moteur) ranger(); } });
  // À l'arrivée : tout tombe une fois, puis se range pour rester lisible
  const vu = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    vu.disconnect(); if (calme.matches || deja) return;
    minuteur = setTimeout(async () => { if (!deja && await tomber()) minuteur = setTimeout(ranger, 2800); }, 700);
  }, { threshold: .5 });
  vu.observe(boite.lastElementChild);
}

// 4. L'adresse e-mail s'ouvre sous le pointeur
if (matchMedia('(hover: hover)').matches && !calme.matches) {
  const mail = $('#mail'), texte = mail.textContent;
  mail.setAttribute('aria-label', texte);
  mail.textContent = '';
  const lettres = [...texte].map(c => { const s = cree('span', '', mail); s.setAttribute('aria-hidden', 'true'); s.textContent = c; return { s, v: 50, but: 50 }; });
  let id = 0;
  const pas = () => {
    let vivant = false;
    for (const l of lettres) { l.v += (l.but - l.v) * .16; if (Math.abs(l.but - l.v) > .4) vivant = true; else l.v = l.but; l.s.style.fontStretch = l.v.toFixed(1) + '%'; }
    id = vivant ? requestAnimationFrame(pas) : 0;
  };
  const viser = x => {
    const rs = lettres.map(l => l.s.getBoundingClientRect());
    lettres.forEach((l, i) => { const d = x === null ? 1 : Math.min(1, Math.abs(rs[i].left + rs[i].width / 2 - x) / 170); l.but = 50 + 62 * (1 - d) ** 2; });
    if (!id) id = requestAnimationFrame(pas);
  };
  mail.addEventListener('pointermove', e => viser(e.clientX));
  mail.addEventListener('pointerleave', () => viser(null));
}
