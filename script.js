/* ALLIAS 25 STUDIO — script.js complet
   Interface Studio + modules AFRICA AI conservés lorsque leurs routes existent.
   Les fonctions locales d'exécution/build nécessitent l'agent Windows et Unity Bridge.
*/
(() => {
  'use strict';

  const API_BASE = window.ALLIAS_API_BASE || 'https://africa-ai-50kl.onrender.com';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const state = {
    user: null,
    token: null,
    conversations: [],
    currentConversationId: null,
    currentPage: 'home',
    busy: false,
    health: null,
    profile: null,
    projects: [],
    memories: [],
    documents: [],
    selectedFiles: [],
    sidebarOpen: false
  };

  const PAGE_NAMES = {
    home: 'Accueil',
    programming: 'Programmation',
    game3d: 'Création de jeux 3D',
    projects: 'Projets',
    explorer: 'Explorateur',
    library: 'Bibliothèque',
    creator: 'Création',
    unity: 'Unity Bridge',
    planner: 'Planifier',
    automation: 'Automatisation',
    settings: 'Paramètres',
    profile: 'Profil',
    connect: 'Connexions'
  };

  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

  function toast(message, type = 'info') {
    const element = $('#toast');
    if (!element) {
      console.log(`[${type}] ${message}`);
      return;
    }
    element.textContent = message;
    element.dataset.type = type;
    element.classList.add('visible');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.classList.remove('visible'), 3500);
  }

  function setBusy(value) {
    state.busy = Boolean(value);
    const button = $('#sendButton');
    if (button) {
      button.disabled = state.busy;
      button.textContent = state.busy ? 'Envoi…' : 'Envoyer';
    }
  }

  async function getAuthToken() {
    if (!state.user) return null;
    try {
      state.token = await state.user.getIdToken();
      return state.token;
    } catch (error) {
      console.error('Token Firebase indisponible :', error);
      return null;
    }
  }

  async function api(path, options = {}) {
    const token = await getAuthToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const message = typeof data === 'object'
        ? data.detail || data.message || `Erreur HTTP ${response.status}`
        : data || `Erreur HTTP ${response.status}`;
      throw new Error(message);
    }
    return data;
  }

  function showLogin() {
    const login = $('#loginScreen');
    const app = $('#appShell');
    if (login) login.hidden = false;
    if (app) app.hidden = true;
  }

  function showApplication() {
    const login = $('#loginScreen');
    const app = $('#appShell');
    if (login) login.hidden = true;
    if (app) app.hidden = false;
    updateUserInterface();
    showStudioHome();
  }

  function updateUserInterface() {
    const user = state.user;
    if (!user) return;

    const name = user.displayName || user.email || 'Utilisateur';
    const email = user.email || '';
    const avatar = user.photoURL || '';

    const nameElement = $('#userName');
    const emailElement = $('#userEmail');
    const avatarElement = $('#userAvatar');

    if (nameElement) nameElement.textContent = name;
    if (emailElement) emailElement.textContent = email;
    if (avatarElement) {
      if (avatar) {
        avatarElement.innerHTML = `<img src="${escapeHTML(avatar)}" alt="Photo de profil">`;
      } else {
        avatarElement.textContent = name.charAt(0).toUpperCase();
      }
    }
  }

  function setConnectionStatus(connected, message = '') {
    const element = $('#connectionStatus');
    if (!element) return;
    element.textContent = message || (connected ? 'Connecté' : 'Déconnecté');
    element.dataset.connected = connected ? 'true' : 'false';
  }

  function showPage(page) {
    if (!PAGE_NAMES[page]) page = 'home';
    state.currentPage = page;

    const title = $('#currentPageTitle');
    if (title) title.textContent = PAGE_NAMES[page];

    $$('.main-nav [data-page], [data-page].nav-item').forEach(button => {
      button.classList.toggle('active', button.dataset.page === page);
      button.setAttribute('aria-current', button.dataset.page === page ? 'page' : 'false');
    });

    const assistant = $('#assistantView');
    const pageView = $('#pageView');
    if (assistant) assistant.hidden = page !== 'home';
    if (pageView) pageView.hidden = page === 'home';

    if (page === 'home') {
      showStudioHome();
      return;
    }
    renderPage(page);
    closeSidebar();
  }

  function showStudioHome() {
    const assistant = $('#assistantView');
    const pageView = $('#pageView');
    if (assistant) assistant.hidden = false;
    if (pageView) pageView.hidden = true;

    const welcome = $('#chatWelcome');
    if (welcome && !welcome.dataset.initialized) {
      welcome.innerHTML = `
        <div class="studio-welcome">
          <p class="eyebrow">ALLIAS 25 STUDIO</p>
          <h1>Que souhaites-tu créer aujourd'hui ?</h1>
          <p>Choisis un espace de travail pour commencer.</p>
          <div class="studio-service-grid">
            <button class="studio-service-card" data-page="programming" type="button">
              <span class="service-icon">⌨️</span>
              <strong>Programmation</strong>
              <span>Écrire, comprendre et améliorer du code.</span>
            </button>
            <button class="studio-service-card" data-page="game3d" type="button">
              <span class="service-icon">🎮</span>
              <strong>Création de jeux 3D</strong>
              <span>Préparer et organiser des projets de jeux.</span>
            </button>
          </div>
        </div>`;
      welcome.dataset.initialized = 'true';
    }
  }

  function renderPage(page) {
    const container = $('#pageView');
    if (!container) return;
    container.hidden = false;

    const renderers = {
      programming: renderProgramming,
      game3d: renderGame3D,
      projects: renderProjects,
      explorer: renderExplorer,
      library: renderLibrary,
      creator: renderCreator,
      unity: renderUnity,
      planner: renderPlanner,
      automation: renderAutomation,
      settings: renderSettings,
      profile: renderProfile,
      connect: renderConnect
    };

    (renderers[page] || renderHomeFallback)(container);
  }

  function pageHeader(title, description) {
    return `
      <header class="page-header">
        <div>
          <p class="eyebrow">ALLIAS 25 STUDIO</p>
          <h1>${escapeHTML(title)}</h1>
          <p>${escapeHTML(description)}</p>
        </div>
      </header>`;
  }

  function renderProgramming(container) {
    container.innerHTML = `
      ${pageHeader('Programmation', 'Un espace pour concevoir, comprendre et améliorer ton code.')}
      <section class="studio-panel">
        <h2>Assistant de programmation</h2>
        <p>Décris le programme que tu veux créer ou colle ton code dans la conversation.</p>
        <div class="quick-prompts">
          <button type="button" data-prompt="Aide-moi à créer un projet logiciel complet. Présente d'abord son architecture, puis les fichiers nécessaires.">Créer un projet</button>
          <button type="button" data-prompt="Analyse mon code, détecte les erreurs et propose une version corrigée en expliquant les changements.">Corriger mon code</button>
          <button type="button" data-prompt="Explique-moi ce code étape par étape avec des exemples.">Expliquer du code</button>
        </div>
        <p class="notice">Pour exécuter un programme sur l'ordinateur, un agent local sécurisé devra être installé et connecté.</p>
        <button type="button" class="primary-button" data-action="go-chat">Ouvrir la conversation</button>
      </section>
      <section class="studio-panel">
        <h2>Importer un fichier de code</h2>
        <p>Sélectionne un fichier texte ou source pour demander à l'IA de l'analyser.</p>
        <input id="programmingFileInput" type="file" accept=".js,.ts,.py,.java,.kt,.cs,.cpp,.c,.html,.css,.json,.xml,.md,.txt">
        <button type="button" data-action="analyze-selected-file">Analyser le fichier</button>
      </section>`;
  }

  function renderGame3D(container) {
    container.innerHTML = `
      ${pageHeader('Création de jeux 3D', 'Prépare tes jeux et organise leur développement avec Unity.')}
      <section class="studio-panel">
        <h2>Créer un jeu</h2>
        <p>Décris ton idée de jeu. L'assistant peut t'aider à préparer le concept, les mécaniques, les scripts et la structure du projet.</p>
        <div class="quick-prompts">
          <button type="button" data-prompt="Aide-moi à concevoir un jeu 3D complet avec Unity. Commence par le concept, les scènes, les personnages, les mécaniques et l'architecture des scripts C#.">Concevoir un jeu</button>
          <button type="button" data-prompt="Prépare un plan détaillé de développement d'un jeu 3D pour Unity, étape par étape.">Planifier un jeu</button>
          <button type="button" data-prompt="Écris un script C# Unity pour mon jeu et explique précisément où le placer et comment le configurer.">Créer un script Unity</button>
        </div>
        <button type="button" class="primary-button" data-action="go-chat">Discuter de mon jeu</button>
      </section>
      <section class="studio-panel">
        <h2>Connexion au moteur Unity</h2>
        <p>La création, l'ouverture et la compilation d'un véritable projet Unity sur Windows nécessitent Unity et le Unity Bridge local.</p>
        <button type="button" data-page="unity">Configurer Unity Bridge</button>
      </section>`;
  }

  function renderProjects(container) {
    container.innerHTML = `
      ${pageHeader('Projets', 'Retrouve et organise tes projets de travail.')}
      <section class="studio-panel">
        <div class="panel-heading">
          <h2>Mes projets</h2>
          <button type="button" data-action="refresh-projects">Actualiser</button>
        </div>
        <div id="projectsList"><p>Chargement des projets…</p></div>
        <button type="button" class="primary-button" data-action="create-project">Nouveau projet</button>
      </section>`;
    loadProjects();
  }

  function renderExplorer(container) {
    container.innerHTML = `
      ${pageHeader('Explorateur', 'Sélectionne des fichiers à analyser ou à importer dans ton espace de travail.')}
      <section class="studio-panel">
        <h2>Importer des fichiers</h2>
        <p>Choisis des fichiers depuis ton appareil. Leur sélection ne les exécute pas.</p>
        <input id="explorerFileInput" type="file" multiple>
        <div id="selectedFilesList"><p>Aucun fichier sélectionné.</p></div>
        <button type="button" data-action="inspect-files">Inspecter les fichiers sélectionnés</button>
        <p class="notice">Les archives ZIP et les projets Unity nécessitent une inspection locale avant toute ouverture ou exécution.</p>
      </section>`;
  }

  function renderLibrary(container) {
    container.innerHTML = `
      ${pageHeader('Bibliothèque', 'Gère les documents et les connaissances disponibles pour l’assistant.')}
      <section class="studio-panel">
        <h2>Ajouter un document</h2>
        <label for="libraryTitle">Titre du document</label>
        <input id="libraryTitle" type="text" placeholder="Titre">
        <label for="libraryContent">Contenu</label>
        <textarea id="libraryContent" rows="6" placeholder="Colle ici le contenu du document…"></textarea>
        <button type="button" class="primary-button" data-action="save-document">Enregistrer le document</button>
      </section>
      <section class="studio-panel">
        <div class="panel-heading">
          <h2>Documents enregistrés</h2>
          <button type="button" data-action="refresh-documents">Actualiser</button>
        </div>
        <div id="documentsList">Chargement…</div>
      </section>`;
    loadDocuments();
  }

  function renderCreator(container) {
    container.innerHTML = `
      ${pageHeader('Création', 'Prépare tes contenus et demandes créatives.')}
      <section class="studio-panel">
        <h2>Créer avec l’assistant</h2>
        <p>Décris précisément ce que tu souhaites produire.</p>
        <div class="quick-prompts">
          <button type="button" data-prompt="Aide-moi à concevoir une image. Propose une description visuelle détaillée et un prompt précis.">Préparer une image</button>
          <button type="button" data-prompt="Aide-moi à préparer un concept de vidéo avec un scénario, un découpage en scènes et des indications visuelles.">Préparer une vidéo</button>
          <button type="button" data-prompt="Aide-moi à concevoir une interface professionnelle et moderne pour mon application.">Concevoir une interface</button>
        </div>
        <p class="notice">La génération effective d'images et de vidéos dépend de services de génération configurés côté serveur. Cette interface ne prétend pas générer un média si le service correspondant n'est pas disponible.</p>
        <button type="button" class="primary-button" data-action="go-chat">Ouvrir l'assistant</button>
      </section>`;
  }

  function renderUnity(container) {
    container.innerHTML = `
      ${pageHeader('Unity Bridge', 'Connexion entre ALLIAS 25 Studio et Unity installé sur Windows.')}
      <section class="studio-panel">
        <h2>État de la connexion</h2>
        <p id="unityBridgeStatus">Unity Bridge non vérifié.</p>
        <p>Le navigateur ne peut pas contrôler directement les fichiers de ton ordinateur ni lancer Unity sans un agent local installé et autorisé.</p>
        <button type="button" data-action="check-unity-bridge">Vérifier la connexion</button>
      </section>
      <section class="studio-panel">
        <h2>Formats de projets</h2>
        <p>Les projets Unity, archives ZIP, fichiers C#, modèles 3D, textures et sons doivent être inspectés avant importation.</p>
        <p class="notice">Aucun fichier importé ne doit être exécuté automatiquement. Une confirmation explicite est nécessaire.</p>
      </section>`;
  }

  function renderPlanner(container) {
    container.innerHTML = `
      ${pageHeader('Planifier', 'Organise tes tâches et tes objectifs.')}
      <section class="studio-panel">
        <h2>Nouvelle tâche</h2>
        <input id="plannerTitle" type="text" placeholder="Titre de la tâche">
        <textarea id="plannerDescription" rows="3" placeholder="Description"></textarea>
        <input id="plannerDueDate" type="date">
        <button type="button" class="primary-button" data-action="save-task">Enregistrer la tâche</button>
      </section>
      <section class="studio-panel">
        <h2>Mes tâches</h2>
        <div id="plannerList">Chargement…</div>
        <button type="button" data-action="refresh-planner">Actualiser</button>
      </section>`;
    loadPlanner();
  }

  function renderAutomation(container) {
    container.innerHTML = `
      ${pageHeader('Automatisation', 'Prépare et suis tes tâches automatisées.')}
      <section class="studio-panel">
        <h2>Automatisations</h2>
        <p>La configuration et l'exécution des automatisations nécessitent des routes serveur et, pour les actions sur ton ordinateur, un agent local.</p>
        <button type="button" data-action="check-health">Vérifier les services</button>
        <div id="automationStatus"></div>
      </section>`;
  }

  function renderSettings(container) {
    container.innerHTML = `
      ${pageHeader('Paramètres', 'Configure ton espace ALLIAS 25 Studio.')}
      <section class="studio-panel">
        <h2>Compte et application</h2>
        <button type="button" data-page="profile">Profil</button>
        <button type="button" data-page="connect">Connexions</button>
        <button type="button" data-action="check-health">État des services</button>
        <button type="button" data-action="logout">Se déconnecter</button>
      </section>
      <section class="studio-panel">
        <h2>Services disponibles</h2>
        <div id="settingsHealth">Vérification…</div>
      </section>`;
    loadHealth();
  }

  function renderProfile(container) {
    const user = state.user || {};
    container.innerHTML = `
      ${pageHeader('Profil', 'Informations de ton compte.')}
      <section class="studio-panel">
        <p><strong>Nom :</strong> ${escapeHTML(user.displayName || 'Non renseigné')}</p>
        <p><strong>Email :</strong> ${escapeHTML(user.email || 'Non renseigné')}</p>
        <p><strong>Identifiant Firebase :</strong> ${escapeHTML(user.uid || '')}</p>
        <button type="button" data-action="logout">Se déconnecter</button>
      </section>`;
  }

  function renderConnect(container) {
    container.innerHTML = `
      ${pageHeader('Connexions', 'État des services associés à ALLIAS 25.')}
      <section class="studio-panel">
        <h2>Services du serveur</h2>
        <div id="connectionHealth">Vérification…</div>
        <button type="button" data-action="check-health">Actualiser l'état</button>
      </section>
      <section class="studio-panel">
        <h2>Services locaux</h2>
        <p>Unity Bridge et l'agent Windows ne sont pas vérifiés par le simple état du serveur.</p>
      </section>`;
    loadHealth();
  }

  function renderHomeFallback(container) {
    container.innerHTML = `${pageHeader('Accueil', 'Bienvenue dans ALLIAS 25 Studio.')}`;
  }

  function appendMessage(role, content) {
    const messages = $('#chatMessages');
    if (!messages) return;

    const item = document.createElement('div');
    item.className = `message message-${role}`;
    const body = document.createElement('div');
    body.className = 'message-content';
    body.textContent = content;
    item.appendChild(body);
    messages.appendChild(item);
    messages.scrollTop = messages.scrollHeight;
  }

  function clearChat() {
    const messages = $('#chatMessages');
    if (messages) messages.innerHTML = '';
  }

  async function sendMessage(text) {
    const message = String(text || '').trim();
    if (!message || state.busy) return;

    if (!state.user) {
      toast('Connecte-toi pour utiliser l’assistant.', 'warning');
      return;
    }

    appendMessage('user', message);
    const input = $('#chatInput');
    if (input) input.value = '';

    setBusy(true);
    try {
      const payload = {
        message,
        conversation_id: state.currentConversationId,
        provider: $('#providerSelect')?.value || 'gemini'
      };

      const result = await api('/api/chat', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      const answer = result.response || result.answer || result.message || 'Aucune réponse reçue.';
      appendMessage('assistant', typeof answer === 'string' ? answer : JSON.stringify(answer, null, 2));

      if (result.conversation_id) {
        state.currentConversationId = result.conversation_id;
      }
      await loadConversations();
    } catch (error) {
      appendMessage('assistant', `Une erreur est survenue : ${error.message}`);
      toast(error.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function loadConversations() {
    try {
      const result = await api('/api/conversations');
      state.conversations = Array.isArray(result) ? result : result.conversations || [];
      renderConversationHistory();
    } catch (error) {
      console.warn('Historique indisponible :', error);
    }
  }

  function renderConversationHistory() {
    const container = $('#conversationHistory');
    if (!container) return;

    container.innerHTML = '';
    state.conversations.forEach(conversation => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'conversation-item';
      button.textContent = conversation.title || conversation.name || 'Nouvelle conversation';
      button.addEventListener('click', () => openConversation(conversation.id));
      container.appendChild(button);
    });
  }

  async function openConversation(id) {
    if (!id) return;
    try {
      const result = await api(`/api/conversations/${encodeURIComponent(id)}/messages`);
      state.currentConversationId = id;
      clearChat();

      const messages = Array.isArray(result) ? result : result.messages || [];
      messages.forEach(message => {
        const role = message.role === 'user' ? 'user' : 'assistant';
        appendMessage(role, message.content || message.message || '');
      });
      showPage('home');
    } catch (error) {
      toast(`Impossible d'ouvrir la conversation : ${error.message}`, 'error');
    }
  }

  function newConversation() {
    state.currentConversationId = null;
    clearChat();
    showPage('home');
    toast('Nouvelle conversation prête.');
  }

  async function loadProjects() {
    const container = $('#projectsList');
    if (!container) return;
    try {
      const result = await api('/api/projects');
      state.projects = Array.isArray(result) ? result : result.projects || [];
      if (!state.projects.length) {
        container.innerHTML = '<p>Aucun projet enregistré pour le moment.</p>';
        return;
      }
      container.innerHTML = state.projects.map(project => `
        <article class="project-item">
          <h3>${escapeHTML(project.name || project.title || 'Projet sans titre')}</h3>
          <p>${escapeHTML(project.description || '')}</p>
        </article>`).join('');
    } catch (error) {
      container.textContent = `Impossible de charger les projets : ${error.message}`;
    }
  }

  async function createProject() {
    const name = prompt('Nom du nouveau projet :');
    if (!name || !name.trim()) return;
    const description = prompt('Description du projet :') || '';

    try {
      await api('/api/projects', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), description })
      });
      toast('Projet enregistré.', 'success');
      loadProjects();
    } catch (error) {
      toast(`Création impossible : ${error.message}`, 'error');
    }
  }

  async function loadPlanner() {
    const container = $('#plannerList');
    if (!container) return;
    try {
      const result = await api('/api/planner');
      const tasks = Array.isArray(result) ? result : result.tasks || [];
      container.innerHTML = tasks.length
        ? tasks.map(task => `<article class="task-item"><strong>${escapeHTML(task.title || 'Tâche')}</strong><p>${escapeHTML(task.description || '')}</p></article>`).join('')
        : '<p>Aucune tâche enregistrée.</p>';
    } catch (error) {
      container.textContent = `Chargement impossible : ${error.message}`;
    }
  }

  async function saveTask() {
    const title = $('#plannerTitle')?.value.trim();
    const description = $('#plannerDescription')?.value.trim() || '';
    const dueDate = $('#plannerDueDate')?.value || '';

    if (!title) {
      toast('Entre un titre pour la tâche.', 'warning');
      return;
    }

    try {
      await api('/api/planner', {
        method: 'POST',
        body: JSON.stringify({ title, description, due_date: dueDate || null })
      });
      toast('Tâche enregistrée.', 'success');
      loadPlanner();
    } catch (error) {
      toast(`Enregistrement impossible : ${error.message}`, 'error');
    }
  }

  async function loadDocuments() {
    const container = $('#documentsList');
    if (!container) return;
    try {
      const result = await api('/api/alias-ai/documents');
      state.documents = Array.isArray(result) ? result : result.documents || [];
      container.innerHTML = state.documents.length
        ? state.documents.map(document => `
          <article class="document-item">
            <strong>${escapeHTML(document.title || 'Document')}</strong>
            <p>${escapeHTML(document.description || document.category || '')}</p>
          </article>`).join('')
        : '<p>Aucun document enregistré.</p>';
    } catch (error) {
      container.textContent = `Chargement impossible : ${error.message}`;
    }
  }

  async function saveDocument() {
    const title = $('#libraryTitle')?.value.trim();
    const content = $('#libraryContent')?.value.trim();

    if (!title || !content) {
      toast('Ajoute un titre et le contenu du document.', 'warning');
      return;
    }

    try {
      await api('/api/alias-ai/documents', {
        method: 'POST',
        body: JSON.stringify({
          title,
          content,
          source: 'ALLIAS 25 Studio',
          category: 'general',
          language: 'fr',
          access_scope: 'private'
        })
      });
      toast('Document enregistré.', 'success');
      $('#libraryTitle').value = '';
      $('#libraryContent').value = '';
      loadDocuments();
    } catch (error) {
      toast(`Enregistrement impossible : ${error.message}`, 'error');
    }
  }

  async function loadHealth() {
    const targets = ['settingsHealth', 'connectionHealth', 'automationStatus'];
    const containers = targets.map(id => document.getElementById(id)).filter(Boolean);
    if (!containers.length) return;

    try {
      const result = await fetch(`${API_BASE}/api/health`).then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      });
      state.health = result;
      setConnectionStatus(true, 'Serveur actif');

      const rows = Object.entries(result).map(([key, value]) => `
        <div class="health-row">
          <span>${escapeHTML(key)}</span>
          <strong>${escapeHTML(typeof value === 'object' ? JSON.stringify(value) : String(value))}</strong>
        </div>`).join('');

      containers.forEach(container => {
        container.innerHTML = rows || '<p>État reçu.</p>';
      });
    } catch (error) {
      setConnectionStatus(false, 'Serveur indisponible');
      containers.forEach(container => {
        container.textContent = `Serveur indisponible : ${error.message}`;
      });
    }
  }

  function showSelectedFiles(files, targetId) {
    const container = document.getElementById(targetId);
    if (!container) return;

    state.selectedFiles = [...files];
    container.innerHTML = state.selectedFiles.length
      ? state.selectedFiles.map(file => `<p>${escapeHTML(file.name)} — ${file.size} octets</p>`).join('')
      : '<p>Aucun fichier sélectionné.</p>';
  }

  async function analyzeFile(file) {
    if (!file) {
      toast('Sélectionne d’abord un fichier.', 'warning');
      return;
    }

    const extension = file.name.split('.').pop().toLowerCase();
    const allowed = ['txt', 'md', 'js', 'ts', 'py', 'java', 'kt', 'cs', 'cpp', 'c', 'html', 'css', 'json', 'xml', 'sql'];

    if (!allowed.includes(extension)) {
      toast('Ce format ne peut pas être lu comme fichier texte ici. Il nécessite un outil spécialisé.', 'warning');
      return;
    }

    if (file.size > 1024 * 1024) {
      toast('Le fichier dépasse la limite de lecture de 1 Mo.', 'warning');
      return;
    }

    const confirmed = confirm(`Lire le contenu de "${file.name}" et l'envoyer à l'assistant pour analyse ?`);
    if (!confirmed) return;

    try {
      const content = await file.text();
      await sendMessage(`Analyse ce fichier : ${file.name}\n\n\`\`\`${extension}\n${content}\n\`\`\``);
    } catch (error) {
      toast(`Lecture impossible : ${error.message}`, 'error');
    }
  }

  function inspectSelectedFiles() {
    const input = $('#explorerFileInput');
    const files = [...(input?.files || [])];
    if (!files.length) {
      toast('Sélectionne au moins un fichier.', 'warning');
      return;
    }

    const summary = files.map(file => ({
      name: file.name,
      size: file.size,
      type: file.type || 'Type non reconnu'
    }));

    const archiveFiles = files.filter(file => /\.(zip|unitypackage)$/i.test(file.name));
    const textFiles = files.filter(file => /\.(txt|md|js|ts|py|java|kt|cs|cpp|c|html|css|json|xml|sql)$/i.test(file.name));

    let message = `Fichiers sélectionnés :\n${summary.map(file => `- ${file.name} (${file.size} octets)`).join('\n')}`;
    if (archiveFiles.length) {
      message += '\n\nLes archives et projets Unity doivent être inspectés localement avant toute ouverture.';
    }
    if (textFiles.length) {
      message += '\n\nLes fichiers texte peuvent être envoyés à l’assistant pour analyse après confirmation.';
    }
    alert(message);
  }

  async function checkUnityBridge() {
    const status = $('#unityBridgeStatus');
    if (status) status.textContent = 'Aucun agent Unity Bridge configuré.';

    toast('Unity Bridge local n’est pas encore connecté.', 'warning');
  }

  function openChatWithPrompt(promptText) {
    showPage('home');
    const input = $('#chatInput');
    if (input) {
      input.value = promptText;
      input.focus();
    }
  }

  function openSidebar() {
    state.sidebarOpen = true;
    $('#sidebar')?.classList.add('open');
    $('#sidebarShade')?.classList.add('visible');
  }

  function closeSidebar() {
    state.sidebarOpen = false;
    $('#sidebar')?.classList.remove('open');
    $('#sidebarShade')?.classList.remove('visible');
  }

  function bindEvents() {
    document.addEventListener('click', event => {
      const pageButton = event.target.closest('[data-page]');
      if (pageButton) {
        event.preventDefault();
        showPage(pageButton.dataset.page);
        return;
      }

      const promptButton = event.target.closest('[data-prompt]');
      if (promptButton) {
        openChatWithPrompt(promptButton.dataset.prompt);
        return;
      }

      const actionButton = event.target.closest('[data-action]');
      if (!actionButton) return;

      const action = actionButton.dataset.action;
      const actions = {
        'go-chat': () => showPage('home'),
        'refresh-projects': loadProjects,
        'create-project': createProject,
        'save-task': saveTask,
        'refresh-planner': loadPlanner,
        'save-document': saveDocument,
        'refresh-documents': loadDocuments,
        'inspect-files': inspectSelectedFiles,
        'check-unity-bridge': checkUnityBridge,
        'check-health': loadHealth,
        'logout': logout,
        'analyze-selected-file': () => {
          const file = $('#programmingFileInput')?.files?.[0];
          analyzeFile(file);
        }
      };

      if (actions[action]) actions[action]();
    });

    $('#chatForm')?.addEventListener('submit', event => {
      event.preventDefault();
      sendMessage($('#chatInput')?.value || '');
    });

    $('#newConversationButton')?.addEventListener('click', newConversation);
    $('#openSidebar')?.addEventListener('click', openSidebar);
    $('#closeSidebar')?.addEventListener('click', closeSidebar);
    $('#sidebarShade')?.addEventListener('click', closeSidebar);

    $('#explorerFileInput')?.addEventListener('change', event => {
      showSelectedFiles(event.target.files, 'selectedFilesList');
    });

    document.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        const input = $('#chatInput');
        if (input && document.activeElement === input) {
          event.preventDefault();
          sendMessage(input.value);
        }
      }
      if (event.key === 'Escape') closeSidebar();
    });

    $$('[data-menu]').forEach(button => {
      button.addEventListener('click', () => {
        const menu = button.dataset.menu;
        const menuActions = {
          fichier: () => showPage('projects'),
          edition: () => toast('Commandes d’édition disponibles selon le champ sélectionné.'),
          affichage: () => document.body.classList.toggle('compact-view'),
          projet: () => showPage('projects'),
          importer: () => showPage('explorer'),
          gameobject: () => showPage('game3d'),
          composants: () => showPage('game3d'),
          construire: () => toast('La compilation nécessite Unity et Unity Bridge.'),
          executer: () => toast('L’exécution locale nécessite un agent sécurisé.'),
          outils: () => showPage('automation'),
          fenetre: () => showPage('library'),
          aide: () => toast('Consulte la documentation du projet ALLIAS 25.')
        };
        (menuActions[menu] || (() => toast(`Menu ${menu}`)))();
      });
    });
  }

  async function logout() {
    try {
      if (window.firebase?.auth) {
        await firebase.auth().signOut();
      }
    } catch (error) {
      console.error('Erreur de déconnexion :', error);
    }
    state.user = null;
    state.token = null;
    state.currentConversationId = null;
    showLogin();
  }

  function bindFirebase() {
    if (!window.firebase || !firebase.auth) {
      showLogin();
      const error = $('#loginError');
      if (error) error.textContent = 'Firebase ne semble pas être chargé.';
      return;
    }

    const auth = firebase.auth();

    $('#googleLoginButton')?.addEventListener('click', async () => {
      const errorElement = $('#loginError');
      if (errorElement) errorElement.textContent = '';

      try {
        const provider = new firebase.auth.GoogleAuthProvider();
        await auth.signInWithPopup(provider);
      } catch (error) {
        console.error('Connexion Google :', error);
        if (errorElement) errorElement.textContent = error.message || 'Connexion impossible.';
      }
    });

    auth.onAuthStateChanged(async user => {
      state.user = user || null;
      if (!user) {
        showLogin();
        return;
      }

      showApplication();
      setConnectionStatus(true);
      await Promise.allSettled([
        loadConversations(),
        loadHealth()
      ]);
    });
  }

  function start() {
    bindEvents();
    bindFirebase();

    if ($('#pageView')) $('#pageView').hidden = true;
    if ($('#assistantView')) $('#assistantView').hidden = false;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
