// Adaptation en JavaScript de python-ai/job_matcher.py (projet CvTech).
// Score = 70 % similarité cosinus TF-IDF + 30 % technologies de l'offre présentes dans le projet.
// Ajouts par rapport à l'original : mots vides ignorés, technologies repérées dans le texte.
{
  const PROJECTS = [
    { id: 'cvtech', name: 'CvTech', skills: ['Flutter', 'Dart', 'Bun', 'TypeScript', 'MongoDB', 'Python', 'Ollama', 'LLM'],
      text: 'application mobile réseau social professionnel messagerie temps réel offres emploi recrutement profil génération CV intelligence artificielle modèle de langage prompts recommandation matching modération classification backend API REST BLoC PDF' },
    { id: 'erudaxis', name: 'Erudaxis', skills: ['Flutter', 'Dart', 'React', 'JavaScript', 'Node.js', 'Express', 'MongoDB', 'LLM', 'GitHub Actions'],
      text: 'ERP gestion scolaire production équipe agile scrum application mobile web backend API REST authentification rôles permissions sécurité chatbot intelligence artificielle tableaux de bord présences pointage maintenance performances devops ci cd git versionnement fusion conflits intégration continue déploiement publication pipeline staging surveillance stockage S3 tests automatisés Jest Selenium Postman messagerie notifications' },
    { id: 'hanouti', name: 'Hanouti Manager', skills: ['Flutter', 'Dart', 'SQLite', 'Riverpod'],
      text: 'application mobile Android hors ligne gestion commerce épicerie ventes achats stock dépenses rapports PDF français arabe tests automatisés unitaires intégration widgets' },
    { id: 'screwpop', name: 'Screw Pop', skills: ['Unity', 'C#'],
      text: 'jeu vidéo mobile puzzle réflexion niveaux gameplay optimisation performances interface boutique missions tests automatisés' },
    { id: 'crystal', name: 'Crystal Clash', skills: ['Unity', 'C#', 'URP'],
      text: 'jeu vidéo tir troisième personne équipe combat génération procédurale gameplay performances shaders' },
    { id: 'ile', name: 'Build & Survive 3D', skills: ['Unity', 'C#', 'URP'],
      text: 'jeu vidéo survie construction île gameplay mobile Android manette fabrication exploration' },
    { id: 'stock', name: 'Gestion de stock', skills: ['C#', '.NET', 'MySQL'],
      text: 'application web ERP gestion produits commandes production expéditions stock architecture MVC API REST CRUD migrations base de données' },
    { id: 'filtrage', name: 'Filtrage de CV par IA', skills: ['Spring', 'Java', 'Angular', 'TypeScript', 'PostgreSQL', 'pgVector', 'LLM'],
      text: 'application web recrutement candidatures CV offres intelligence artificielle recherche sémantique similarité embeddings backend API REST' },
    { id: 'rh', name: 'RH Management', skills: ['JWT', 'SMTP'],
      text: 'gestion ressources humaines personnel backend API REST authentification sécurité jeton envoi e-mails' },
    { id: 'elearning', name: 'Plateforme e-learning', skills: ['Laravel', 'PHP', 'MySQL'],
      text: 'plateforme web formation cours authentification gestion rôles base de données' },
    { id: 'steg', name: 'Application RH (stage STEG)', skills: ['Node.js', 'Express', 'MongoDB', 'JavaScript'],
      text: 'application web gestion ressources humaines personnel backend API REST sécurisée' },
    { id: 'films', name: 'Application de films', skills: ['Ionic', 'Angular', 'TypeScript', 'Firebase'],
      text: 'application mobile hybride films favoris playlists matching utilisateurs administration authentification caméra' },
    { id: 'babycare', name: 'Baby Care', skills: ['Flutter', 'Dart', 'Firebase', 'GitHub Actions'],
      text: 'application mobile tests unitaires intégration widgets intégration continue déploiement CI/CD' },
  ];

  const OFFERS = {
    'Flutter et IA': "Nous recherchons une développeuse ou un développeur Flutter pour notre application mobile. Vous intégrerez des modèles de langage (LLM) et un chatbot, consommerez des API REST et travaillerez en équipe agile. Dart, MongoDB et Python appréciés.",
    'Web full-stack': "Nous cherchons un profil full-stack pour notre application web de gestion : interface React, backend Node.js et Express, base MongoDB. Vous concevrez des API REST sécurisées, gérerez l'authentification et les rôles, et suivrez des tableaux de bord.",
    'Backend .NET': "Poste de développement backend C# et .NET. Vous ferez évoluer notre ERP de gestion des commandes et du stock : architecture MVC, API REST, base de données MySQL.",
    'Jeu Unity': "Studio de jeux mobiles, nous cherchons un profil Unity et C# pour le gameplay d'un jeu de réflexion : création de niveaux, optimisation des performances, interface et tests automatisés.",
  };

  const STOP = new Set(('les des une pour dans avec sur par que qui est sont aux nos notre nous vous votre vos ses son leur leurs plus sans ' +
    'pas ces cette elle ils été être avoir fait faire ferez recherchons cherchons recherche poste profil développeur développeuse développement ' +
    'apprécié appréciés and the for with you our are will').split(' '));

  const SKILLS = [...new Set(PROJECTS.flatMap(p => p.skills))];

  const tokenize = text => text.toLowerCase().replace(/[^a-z0-9àâäéèêëîïôùûüç\s]/g, ' ')
    .split(/\s+/).filter(t => t.length > 2 && !STOP.has(t));

  const count = tokens => {
    const doc = new Map();
    for (const t of tokens) doc.set(t, (doc.get(t) || 0) + 1);
    return { doc, total: tokens.length || 1 };
  };

  const hasSkill = (text, skill) => {
    const s = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(^|[^\\p{L}\\p{N}])' + s + '($|[^\\p{L}\\p{N}#+])', 'iu').test(text);
  };

  const cosine = (a, b, idf) => {
    let dot = 0, na = 0, nb = 0;
    for (const [t, w] of idf) {
      const x = (a.doc.get(t) || 0) / a.total * w, y = (b.doc.get(t) || 0) / b.total * w;
      dot += x * y; na += x * x; nb += y * y;
    }
    return na && nb ? dot / Math.sqrt(na * nb) : 0;
  };

  const rank = offer => {
    const docs = [count(tokenize(offer)), ...PROJECTS.map(p => count(tokenize(p.text + ' ' + p.skills.join(' '))))];
    const idf = new Map();
    for (const d of docs) for (const t of d.doc.keys()) if (!idf.has(t))
      idf.set(t, Math.log((docs.length + 1) / (docs.filter(o => o.doc.has(t)).length + 1)) + 1);
    const wanted = SKILLS.filter(s => hasSkill(offer, s));
    return PROJECTS.map((p, i) => {
      const skills = wanted.filter(s => p.skills.includes(s));
      const overlap = wanted.length ? skills.length / wanted.length : 0;
      const known = new Set(p.skills.flatMap(tokenize));
      const words = [...docs[i + 1].doc.keys()].filter(t => docs[0].doc.has(t) && !known.has(t));
      const score = Math.round((0.7 * cosine(docs[0], docs[i + 1], idf) + 0.3 * overlap) * 100);
      return { ...p, score, common: [...skills, ...words].slice(0, 7) };
    }).filter(p => p.score > 0 && p.common.length).sort((a, b) => b.score - a.score).slice(0, 4);
  };

  const field = document.getElementById('offer');
  const list = document.getElementById('ranking');
  const presets = document.getElementById('presets');
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };

  const draw = () => {
    const results = rank(field.value);
    const avant = new Map([...list.children].map(li => [li.dataset.id, li]));
    const places = new Map([...avant].map(([id, li]) => [id, li.offsetTop]));
    list.replaceChildren(...results.map(r => {
      let li = avant.get(r.id);
      if (!li) {
        li = el('li'); li.dataset.id = r.id;
        const top = el('div', 'top'), a = el('a', '', r.name), bar = el('div', 'bar');
        a.href = '#' + r.id; bar.append(el('i'));
        top.append(a, el('span')); li.append(top, bar, el('p'));
      }
      li.querySelector('.top span').textContent = r.score + ' / 100';
      li.querySelector('p').textContent = 'En commun : ' + r.common.join(', ');
      li.querySelector('.bar i').style.width = r.score + '%';
      return li;
    }));
    // Chaque projet glisse de son ancienne place à la nouvelle
    if (avant.size && !matchMedia('(prefers-reduced-motion: reduce)').matches) for (const li of list.children) {
      const y = places.has(li.dataset.id) ? places.get(li.dataset.id) - li.offsetTop : 60;
      if (y) li.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,1,.3,1)' });
    }
    if (!results.length) list.append(el('li', '', field.value.trim()
      ? "Aucun projet ne partage de mots avec ce texte. Essayez d'y ajouter les technologies demandées."
      : "Collez le texte d'une offre pour voir le classement."));
    for (const b of presets.querySelectorAll('button')) b.setAttribute('aria-pressed', OFFERS[b.textContent] === field.value);
  };

  for (const name of Object.keys(OFFERS)) {
    const b = el('button', '', name);
    b.type = 'button';
    b.addEventListener('click', () => { field.value = OFFERS[name]; draw(); });
    presets.append(b);
  }
  field.addEventListener('input', draw);
  field.value = Object.values(OFFERS)[0];
  draw();
}
