// --- 1. DONNÉES DE SECOURS ---
const fallbackListings = [
  {
    id: 1,
    role: 'specialiste',
    name: 'Marc-Antoine K.',
    specialty: "Architecture Logistique & Chaîne d'approvisionnement",
    city: 'Douala',
    dates: '12 – 16 Déc. 2026',
    topic: 'Flux & Organisation',
    bio: "De passage à Douala pour 5 jours. Disponible pour échanger physiquement avec des PME locales sur l'optimisation de leurs flux et stocks, sans engagement commercial."
  },
  {
    id: 2,
    role: 'entreprise',
    name: 'Atelier Kora',
    specialty: 'Transformation Agroalimentaire',
    city: 'Yaoundé',
    dates: 'Ouvert cette semaine',
    topic: 'Conditionnement & Qualité',
    bio: "Nous ouvrons notre atelier à un spécialiste du conditionnement ou de la qualité pour un regard extérieur constructif autour d'un café et d'une visite terrain."
  }
];

const demoCarnet = {
  ref_code: 'DD-2026-001',
  junction_code: 'DDJ-261203-0001-3',
  likes_count: 0,
  city: 'Douala',
  period: 'Novembre 2026 · 2 demi-journées',
  specialist_name: 'Hélène M.',
  specialist_role: 'Stratégie Commerciale & Distribution',
  company_name: 'Maison Nyambe',
  company_activity: 'Artisanat & Mobilier contemporain · Douala',
  context_summary: 'Échange physique de 2 demi-journées autour de la structuration des partenariats distributeurs et de la présentation catalogue.',
  specialist_review: "Une équipe d'une grande clarté sur son savoir-faire et ses exigences de fabrication. Nos échanges ont été directs, ouverts et constructifs : on sent une structure solide qui sait écouter et transformer rapidement une idée en action concrète.",
  company_review: "Hélène a immédiatement saisi les réalités de notre atelier sans discours théorique inutile. Son regard extérieur sur notre approche commerciale nous a permis d'éclaircir nos priorités en quelques heures d'échange.",
  specialist_validated: true,
  company_validated: true,
  specialist_validated_at: null,
  company_validated_at: null
};

let listings = [];
let carnets = [demoCarnet];
let exchanges = [];
let currentCarnet = demoCarnet;
let editingCarnetRef = null;
let linkedExchangeId = null;
let activeExchangeId = null;
let selectedTargetName = '';
let currentUser = null;
let currentProfile = null;

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getInitials(name = '') {
  const clean = String(name || '').trim();
  if (!clean) return 'DD';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function generateObjectiveJunctionCode(seedNum = null) {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const datePart = `${yy}${mm}${dd}`;

  const core = seedNum
    ? String(Math.abs(Number(seedNum))).padStart(4, '0').slice(-4)
    : String(Math.floor(1000 + Math.random() * 9000));

  const digits = (datePart + core).split('').map(Number);
  const checkDigit = digits.reduce((acc, n, idx) => acc + n * (idx + 1), 0) % 10;

  return `DDJ-${datePart}-${core}-${checkDigit}`;
}

function isValidJunctionFormat(code = '') {
  const cleaned = String(code).trim().toUpperCase();
  const match = /^DDJ-(\d{6})-(\d{4})-(\d)$/.exec(cleaned);
  if (!match) return false;
  const [, datePart, core, checkStr] = match;
  const digits = (datePart + core).split('').map(Number);
  const expected = digits.reduce((acc, n, idx) => acc + n * (idx + 1), 0) % 10;
  return Number(checkStr) === expected;
}

function getRoleLabel(role) {
  if (role === 'specialiste') return 'Professionnel de passage';
  if (role === 'talent_local') return 'Talent local';
  return 'Structure';
}

function getRoleBadgeClass(role) {
  if (role === 'specialiste') return 'badge-expert';
  if (role === 'talent_local') return 'badge-talent';
  return 'badge-company';
}

function getExchangeStatusLabel(status) {
  if (status === 'convenu') return 'Échange convenu';
  if (status === 'effectue') return 'Rencontre effectuée';
  return 'En attente';
}

// --- 2. NAVIGATION ENTRE LES VUES & MON ESPACE ---
const navButtons = document.querySelectorAll('.nav-btn');
const views = document.querySelectorAll('.view');
const wsNavButtons = document.querySelectorAll('.ws-nav-btn[data-ws-tab]');
const wsPanels = document.querySelectorAll('.ws-panel');

window.switchView = function(viewName) {
  navButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  views.forEach(view => {
    view.classList.toggle('active', view.id === `view-${viewName}`);
  });
  if (viewName === 'exchanges' || viewName === 'workspace') {
    loadExchanges();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.switchWorkspaceTab = function(tabName) {
  switchView('workspace');
  wsNavButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.wsTab === tabName);
  });
  wsPanels.forEach(panel => {
    panel.classList.toggle('active', panel.id === `ws-tab-${tabName}`);
  });
  if (tabName === 'exchanges') {
    loadExchanges();
  }
};

window.openExploreWithRole = function(roleValue) {
  const roleSelect = document.getElementById('filter-role');
  if (roleSelect) roleSelect.value = roleValue;
  syncRolePills(roleValue);
  renderListings();
  switchView('explore');
};

window.openPublishView = function() {
  if (!currentUser) {
    openAuthModal('Connectez-vous ou créez un compte pour publier un créneau.');
    return;
  }
  switchWorkspaceTab('publish');
};

navButtons.forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

wsNavButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.wsTab) switchWorkspaceTab(btn.dataset.wsTab);
  });
});

// --- 3. COMPTES UTILISATEURS (MODALE + SUPABASE AUTH + PROFILES) ---
const authModal = document.getElementById('auth-modal');
const openAuthBtn = document.getElementById('btn-open-auth');
const closeAuthBtn = document.getElementById('btn-close-auth');
const authForm = document.getElementById('auth-form');
const authStatus = document.getElementById('auth-status');
const signupBtn = document.getElementById('btn-signup');
const logoutBtn = document.getElementById('btn-logout');
const topbarAvatar = document.getElementById('topbar-avatar');
const topbarAuthLabel = document.getElementById('topbar-auth-label');
const navWorkspaceBtn = document.getElementById('nav-workspace-btn');
const wsGreeting = document.getElementById('ws-greeting');
const userDisplayRole = document.getElementById('user-display-role');
const userDisplayMeta = document.getElementById('user-display-meta');
const profileEditForm = document.getElementById('profile-edit-form');
const profileSaveStatus = document.getElementById('profile-save-status');

function openAuthModal(note = '') {
  if (authStatus) authStatus.textContent = note;
  if (authModal) authModal.classList.remove('hidden');
}

function closeAuthModal() {
  if (authModal) authModal.classList.add('hidden');
}

if (openAuthBtn) {
  openAuthBtn.addEventListener('click', () => {
    if (currentUser) {
      switchWorkspaceTab('dashboard');
    } else {
      openAuthModal('');
    }
  });
}

if (closeAuthBtn) {
  closeAuthBtn.addEventListener('click', closeAuthModal);
}

function applyProfileToForm() {
  const pubNameInput = document.getElementById('pub-name');
  const pubRoleSelect = document.getElementById('pub-role');
  const pubCityInput = document.getElementById('pub-city');
  const pubSpecialtyInput = document.getElementById('pub-specialty');

  if (!currentProfile) return;
  if (pubNameInput && !pubNameInput.value.trim()) {
    pubNameInput.value = currentProfile.full_name || '';
  }
  if (pubRoleSelect && currentProfile.role) {
    pubRoleSelect.value = currentProfile.role;
  }
  if (pubCityInput && !pubCityInput.value.trim() && currentProfile.city) {
    pubCityInput.value = currentProfile.city;
  }
  if (pubSpecialtyInput && !pubSpecialtyInput.value.trim() && currentProfile.specialty) {
    pubSpecialtyInput.value = currentProfile.specialty;
  }
}

function renderAuthUI() {
  if (currentUser) {
    const displayName = currentProfile?.full_name || currentUser.email || 'Membre';
    const role = currentProfile?.role || 'talent_local';
    const city = currentProfile?.city || '';
    const specialty = currentProfile?.specialty || '';

    if (topbarAvatar) topbarAvatar.textContent = getInitials(displayName);
    if (topbarAuthLabel) topbarAuthLabel.textContent = displayName;
    if (navWorkspaceBtn) navWorkspaceBtn.classList.remove('hidden');
    if (wsGreeting) wsGreeting.textContent = `Bonjour ${displayName} 👋`;

    if (userDisplayRole) {
      userDisplayRole.textContent = getRoleLabel(role);
      userDisplayRole.className = `badge ${getRoleBadgeClass(role)}`;
    }

    if (userDisplayMeta) {
      const parts = [city, specialty].filter(Boolean);
      userDisplayMeta.textContent = parts.length > 0
        ? `${parts.join(' · ')} · Aperçu de votre activité sur DaliDash.`
        : 'Aperçu de votre activité sur DaliDash.';
    }

    const profCityInput = document.getElementById('prof-city');
    const profSpecInput = document.getElementById('prof-specialty');
    if (profCityInput) profCityInput.value = city;
    if (profSpecInput) profSpecInput.value = specialty;

    applyProfileToForm();
  } else {
    if (topbarAvatar) topbarAvatar.textContent = '?';
    if (topbarAuthLabel) topbarAuthLabel.textContent = 'Se connecter';
    if (navWorkspaceBtn) navWorkspaceBtn.classList.add('hidden');
    if (wsGreeting) wsGreeting.textContent = 'Bonjour 👋';
  }
}

async function fetchOrCreateProfile(user, fallbackName = '', fallbackRole = 'talent_local') {
  if (!supabaseClient || !user) return;

  const { data } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (data) {
    currentProfile = data;
  } else {
    const profilePayload = {
      id: user.id,
      full_name: fallbackName || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Membre',
      role: fallbackRole || user.user_metadata?.role || 'talent_local',
      city: '',
      specialty: ''
    };
    const { data: created } = await supabaseClient
      .from('profiles')
      .insert([profilePayload])
      .select()
      .maybeSingle();
    currentProfile = created || profilePayload;
  }
  renderAuthUI();
  renderListings();
  renderExchanges();
}

if (profileEditForm) {
  profileEditForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!supabaseClient || !currentUser) return;

    const city = document.getElementById('prof-city').value.trim();
    const specialty = document.getElementById('prof-specialty').value.trim();

    if (profileSaveStatus) profileSaveStatus.textContent = 'Enregistrement...';

    const { data, error } = await supabaseClient
      .from('profiles')
      .update({ city, specialty })
      .eq('id', currentUser.id)
      .select()
      .maybeSingle();

    if (error) {
      if (profileSaveStatus) profileSaveStatus.textContent = 'Erreur : ' + error.message;
      return;
    }

    currentProfile = data || { ...(currentProfile || {}), city, specialty };
    renderAuthUI();
    if (profileSaveStatus) profileSaveStatus.textContent = 'Profil enregistré.';
    setTimeout(() => {
      if (profileSaveStatus) profileSaveStatus.textContent = '';
    }, 1500);
  });
}

async function initAuth() {
  if (!supabaseClient || !supabaseClient.auth) {
    renderAuthUI();
    return;
  }

  const { data: { session } } = await supabaseClient.auth.getSession();
  currentUser = session?.user || null;
  if (currentUser) {
    await fetchOrCreateProfile(currentUser);
  } else {
    renderAuthUI();
  }

  supabaseClient.auth.onAuthStateChange(async (_event, sessionData) => {
    currentUser = sessionData?.user || null;
    if (currentUser) {
      await fetchOrCreateProfile(currentUser);
    } else {
      currentProfile = null;
      renderAuthUI();
      renderListings();
      renderExchanges();
    }
  });
}

if (authForm) {
  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!supabaseClient) return;

    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;
    if (authStatus) authStatus.textContent = 'Connexion en cours...';

    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      if (authStatus) authStatus.textContent = 'Erreur de connexion : ' + error.message;
      return;
    }

    currentUser = data.user;
    await fetchOrCreateProfile(currentUser);
    authForm.reset();
    if (authStatus) authStatus.textContent = '';
    closeAuthModal();
    switchWorkspaceTab('dashboard');
  });
}

if (signupBtn) {
  signupBtn.addEventListener('click', async () => {
    if (!supabaseClient) return;

    const fullName = document.getElementById('auth-name').value.trim();
    const role = document.getElementById('auth-role').value;
    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;

    if (!email || !password) {
      if (authStatus) authStatus.textContent = 'Renseignez votre e-mail et un mot de passe (6 caractères minimum).';
      return;
    }

    if (authStatus) authStatus.textContent = 'Création du compte en cours...';
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, role } }
    });

    if (error) {
      if (authStatus) authStatus.textContent = 'Erreur d’inscription : ' + error.message;
      return;
    }

    if (data.user && data.session) {
      currentUser = data.user;
      await fetchOrCreateProfile(currentUser, fullName, role);
      authForm.reset();
      if (authStatus) authStatus.textContent = '';
      closeAuthModal();
      switchWorkspaceTab('dashboard');
    } else {
      if (authStatus) authStatus.textContent = 'Compte créé ! Vérifiez votre boîte mail si la confirmation par e-mail est activée, puis connectez-vous.';
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', async () => {
    if (!supabaseClient) return;
    await supabaseClient.auth.signOut();
    currentUser = null;
    currentProfile = null;
    renderAuthUI();
    renderListings();
    renderExchanges();
    switchView('home');
  });
}

// --- 4. CHARGEMENT ET FILTRAGE DES CRÉNEAUX (EXPLORER) ---
async function loadListings() {
  if (!supabaseClient) {
    listings = [...fallbackListings];
    renderListings();
    return;
  }

  const { data, error } = await supabaseClient
    .from('listings')
    .select('*')
    .order('created_at', { ascending: false });

  if (!error && data && data.length > 0) {
    listings = data;
  } else {
    listings = [...fallbackListings];
  }

  renderListings();
}

const listingsGrid = document.getElementById('listings-grid');
const filterKeyword = document.getElementById('filter-keyword');
const filterRole = document.getElementById('filter-role');
const filterCity = document.getElementById('filter-city');
const filterCitySide = document.getElementById('filter-city-side');
const filterMyListings = document.getElementById('filter-my-listings');
const rolePills = document.querySelectorAll('#role-pills .chip');
const runSearchBtn = document.getElementById('btn-run-search');
const applyFiltersBtn = document.getElementById('btn-apply-filters');

function syncRolePills(roleValue) {
  rolePills.forEach(chip => {
    chip.classList.toggle('active', chip.dataset.role === roleValue);
  });
}

function renderListings() {
  if (!listingsGrid) return;
  const kwValue = filterKeyword ? filterKeyword.value.trim().toLowerCase() : '';
  const roleValue = filterRole ? filterRole.value : 'all';
  const cityTop = filterCity ? filterCity.value.trim().toLowerCase() : '';
  const citySide = filterCitySide ? filterCitySide.value.trim().toLowerCase() : '';
  const cityValue = cityTop || citySide;
  const onlyMineListings = filterMyListings ? filterMyListings.checked : false;

  const filtered = listings.filter(item => {
    const matchRole = roleValue === 'all' || item.role === roleValue;
    const matchCity = !cityValue || (item.city && item.city.toLowerCase().includes(cityValue));
    const haystack = [item.name, item.specialty, item.topic, item.bio, item.city]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const matchKw = !kwValue || haystack.includes(kwValue);
    const matchMine = !onlyMineListings || (currentUser && item.user_id === currentUser.id);
    return matchRole && matchCity && matchKw && matchMine;
  });

  if (filtered.length === 0) {
    listingsGrid.innerHTML = `
      <p class="muted-text" style="grid-column: 1 / -1;">
        Aucun créneau disponible ne correspond à ces critères pour le moment.
      </p>`;
    return;
  }

  listingsGrid.innerHTML = filtered.map(item => {
    const badgeClass = getRoleBadgeClass(item.role);
    const badgeLabel = getRoleLabel(item.role);
    const safeName = escapeHtml(item.name);
    const safeJsName = String(item.name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

    return `
      <article class="card">
        <div class="card-meta">
          <span class="badge ${badgeClass}">${badgeLabel}</span>
          <span class="card-location">📍 ${escapeHtml(item.city)} · ${escapeHtml(item.dates)}</span>
        </div>
        <div class="listing-identity">
          <div class="avatar-circle small">${escapeHtml(getInitials(item.name))}</div>
          <div>
            <h3>${safeName}</h3>
            <p class="role-label">${escapeHtml(item.specialty)}</p>
          </div>
        </div>
        <p class="card-desc">${escapeHtml(item.bio)}</p>
        <div class="card-footer">
          <span class="card-topic">Sujet : ${escapeHtml(item.topic)}</span>
          <div class="card-actions-inline">
            ${currentUser && item.user_id === currentUser.id
              ? `<button type="button" class="btn-outline" onclick="deleteListing(${item.id})">Clôturer</button>`
              : ''}
            <button type="button" class="btn-terracotta" onclick="openConnectModal('${safeJsName}')">
              Proposer un échange
            </button>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

rolePills.forEach(chip => {
  chip.addEventListener('click', () => {
    const val = chip.dataset.role;
    if (filterRole) filterRole.value = val;
    syncRolePills(val);
    renderListings();
  });
});

if (filterRole) {
  filterRole.addEventListener('change', () => {
    syncRolePills(filterRole.value);
    renderListings();
  });
}

if (filterCity) {
  filterCity.addEventListener('input', () => {
    if (filterCitySide && filterCitySide.value !== filterCity.value) {
      filterCitySide.value = filterCity.value;
    }
    renderListings();
  });
}

if (filterCitySide) {
  filterCitySide.addEventListener('input', () => {
    if (filterCity && filterCity.value !== filterCitySide.value) {
      filterCity.value = filterCitySide.value;
    }
    renderListings();
  });
}

if (filterKeyword) filterKeyword.addEventListener('input', renderListings);
if (filterMyListings) filterMyListings.addEventListener('change', renderListings);
if (runSearchBtn) runSearchBtn.addEventListener('click', renderListings);
if (applyFiltersBtn) applyFiltersBtn.addEventListener('click', renderListings);

// --- 5. PUBLICATION ET CLÔTURE D'UN CRÉNEAU ---
const publishForm = document.getElementById('publish-form');

if (publishForm) {
  publishForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const newEntry = {
      role: document.getElementById('pub-role').value,
      name: document.getElementById('pub-name').value.trim(),
      specialty: document.getElementById('pub-specialty').value.trim(),
      city: document.getElementById('pub-city').value.trim(),
      dates: document.getElementById('pub-dates').value.trim(),
      topic: document.getElementById('pub-specialty').value.trim(),
      bio: document.getElementById('pub-bio').value.trim(),
      user_id: currentUser ? currentUser.id : null
    };

    if (supabaseClient) {
      const { error } = await supabaseClient.from('listings').insert([newEntry]);
      if (error) {
        alert("Erreur lors de l'enregistrement : " + error.message);
        return;
      }
      await loadListings();
    } else {
      listings.unshift({ id: Date.now(), ...newEntry });
      renderListings();
    }

    publishForm.reset();
    applyProfileToForm();
    switchView('explore');
  });
}

window.deleteListing = async function(listingId) {
  if (!confirm('Retirer ce créneau des rencontres ouvertes ?')) return;
  if (supabaseClient) {
    const { error } = await supabaseClient
      .from('listings')
      .delete()
      .eq('id', listingId);
    if (error) {
      alert('Impossible de retirer ce créneau : ' + error.message);
      return;
    }
  }
  listings = listings.filter(item => item.id !== listingId);
  renderListings();
};

// --- 6. MES ÉCHANGES & PROCHAINES RENCONTRES ---
const exchangesList = document.getElementById('exchanges-list');
const upcomingListEl = document.getElementById('ws-upcoming-list');
const refreshExchangesBtn = document.getElementById('btn-refresh-exchanges');
const filterExchangeStatus = document.getElementById('filter-exchange-status');
const filterMyExchanges = document.getElementById('filter-my-exchanges');
const threadPanel = document.getElementById('exchange-thread-panel');
const threadTitle = document.getElementById('thread-title');
const threadSubtitle = document.getElementById('thread-subtitle');
const threadMessagesEl = document.getElementById('thread-messages');
const threadMessageForm = document.getElementById('thread-message-form');
const closeThreadBtn = document.getElementById('btn-close-thread');

function renderUpcomingWidget() {
  if (!upcomingListEl) return;
  const activeItems = exchanges.filter(inv => (inv.status || 'en_attente') !== 'effectue').slice(0, 3);
  if (activeItems.length === 0) {
    upcomingListEl.innerHTML = `<p class="muted-text">Aucune rencontre planifiée pour le moment.</p>`;
    return;
  }
  upcomingListEl.innerHTML = activeItems.map(inv => `
    <div class="upcoming-item">
      <span class="upcoming-tag">${escapeHtml(getExchangeStatusLabel(inv.status || 'en_attente'))}</span>
      <strong>Échange avec ${escapeHtml(inv.target_name || 'un membre')}</strong>
      <p>${escapeHtml(inv.sender_contact || '')}</p>
    </div>
  `).join('');
}

function renderExchanges() {
  const badgeEl = document.getElementById('exchanges-badge');
  if (badgeEl) {
    const pendingCount = exchanges.filter(inv => (inv.status || 'en_attente') === 'en_attente').length;
    badgeEl.textContent = String(pendingCount);
    badgeEl.classList.toggle('hidden', pendingCount === 0);
  }

  renderUpcomingWidget();

  if (!exchangesList) return;
  const statusFilter = filterExchangeStatus ? filterExchangeStatus.value : 'all';
  const onlyMineExchanges = filterMyExchanges ? filterMyExchanges.checked : false;
  const myLabels = [currentProfile?.full_name, currentUser?.email]
    .filter(Boolean)
    .map(v => v.trim().toLowerCase());

  const visibleExchanges = exchanges.filter(inv => {
    const st = inv.status || 'en_attente';
    const matchStatus = statusFilter === 'all' || st === statusFilter;
    const isMine = !currentUser
      ? false
      : (inv.sender_user_id === currentUser.id) ||
        myLabels.some(lbl =>
          (inv.target_name && inv.target_name.toLowerCase().includes(lbl)) ||
          (inv.sender_contact && inv.sender_contact.toLowerCase().includes(lbl))
        );
    const matchMine = !onlyMineExchanges || isMine;
    return matchStatus && matchMine;
  });

  if (visibleExchanges.length === 0) {
    exchangesList.innerHTML = `<p class="muted-text" style="grid-column: 1 / -1;">Aucune proposition d'échange ne correspond à ce filtre.</p>`;
    return;
  }

  exchangesList.innerHTML = visibleExchanges.map(inv => {
    const st = inv.status || 'en_attente';
    const safeJsTarget = String(inv.target_name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    return `
      <article class="card">
        <div class="card-meta">
          <span class="badge badge-expert">${escapeHtml(getExchangeStatusLabel(st))}</span>
          <span class="card-location">Pour : ${escapeHtml(inv.target_name || 'Profil')}</span>
        </div>
        <h3>De : ${escapeHtml(inv.sender_contact || 'Contact')}</h3>
        <p class="card-desc">${escapeHtml(inv.message || '')}</p>
        <div class="card-footer">
          <select aria-label="Statut de l'échange" onchange="updateExchangeStatus(${inv.id}, this.value)">
            <option value="en_attente" ${st === 'en_attente' ? 'selected' : ''}>En attente</option>
            <option value="convenu" ${st === 'convenu' ? 'selected' : ''}>Échange convenu</option>
            <option value="effectue" ${st === 'effectue' ? 'selected' : ''}>Rencontre effectuée</option>
          </select>
          <div class="card-actions-inline">
            <button type="button" class="btn-outline" onclick="openExchangeThread(${inv.id})">
              Discuter
            </button>
            <button type="button" class="btn-terracotta" onclick="openCarnetFromExchange('${safeJsTarget}', ${inv.id})">
              Rédiger un Carnet
            </button>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

async function loadThreadMessages(invitationId) {
  if (!threadMessagesEl) return;
  const inv = exchanges.find(item => item.id === invitationId);

  const initialNote = inv && inv.message
    ? `
      <div class="thread-msg">
        <div class="thread-msg-meta">
          <strong>${escapeHtml(inv.sender_contact || 'Initiateur')}</strong> · Proposition initiale
        </div>
        <div>${escapeHtml(inv.message)}</div>
      </div>
    `
    : '';

  if (!supabaseClient) {
    threadMessagesEl.innerHTML = initialNote || `<p class="muted-text">Connectez Supabase pour charger les messages.</p>`;
    return;
  }

  const { data, error } = await supabaseClient
    .from('exchange_messages')
    .select('*')
    .eq('invitation_id', invitationId)
    .order('created_at', { ascending: true });

  if (error) {
    threadMessagesEl.innerHTML = initialNote + `<p class="muted-text">Erreur chargement messages : ${escapeHtml(error.message)}</p>`;
    return;
  }

  const repliesHtml = (data || []).map(msg => {
    const dateLabel = msg.created_at
      ? new Date(msg.created_at).toLocaleString('fr-FR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })
      : '';
    return `
      <div class="thread-msg">
        <div class="thread-msg-meta">
          <strong>${escapeHtml(msg.sender_name || 'Participant')}</strong>${dateLabel ? ` · ${escapeHtml(dateLabel)}` : ''}
        </div>
        <div>${escapeHtml(msg.body || '')}</div>
      </div>
    `;
  }).join('');

  threadMessagesEl.innerHTML = (initialNote + repliesHtml) || `<p class="muted-text">Aucun message dans ce fil pour le moment.</p>`;
  threadMessagesEl.scrollTop = threadMessagesEl.scrollHeight;
}

window.openExchangeThread = async function(invitationId) {
  activeExchangeId = invitationId;
  const inv = exchanges.find(item => item.id === invitationId);
  if (!threadPanel || !inv) return;

  if (threadTitle) threadTitle.textContent = `Préparer l'échange avec ${inv.target_name || 'ce profil'}`;
  if (threadSubtitle) threadSubtitle.textContent = `Initié par ${inv.sender_contact || 'un membre'} — Calez ici le lieu, l'horaire et les sujets du rendez-vous.`;

  const senderInput = document.getElementById('thread-sender');
  if (senderInput && currentProfile?.full_name) {
    senderInput.value = currentProfile.full_name;
  }

  threadPanel.classList.remove('hidden');
  await loadThreadMessages(invitationId);
  threadPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

if (closeThreadBtn && threadPanel) {
  closeThreadBtn.addEventListener('click', () => {
    activeExchangeId = null;
    threadPanel.classList.add('hidden');
  });
}

if (threadMessageForm) {
  threadMessageForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeExchangeId) return;

    const senderInput = document.getElementById('thread-sender');
    const bodyInput = document.getElementById('thread-body');
    const senderName = senderInput ? senderInput.value.trim() : '';
    const bodyText = bodyInput ? bodyInput.value.trim() : '';

    if (!senderName || !bodyText) return;

    if (supabaseClient) {
      const { error } = await supabaseClient.from('exchange_messages').insert([
        {
          invitation_id: activeExchangeId,
          sender_name: senderName,
          sender_user_id: currentUser ? currentUser.id : null,
          body: bodyText
        }
      ]);

      if (error) {
        alert("Erreur lors de l'envoi du message : " + error.message);
        return;
      }
    }

    if (bodyInput) bodyInput.value = '';
    await loadThreadMessages(activeExchangeId);
  });
}

window.updateExchangeStatus = async function(id, nextStatus) {
  if (!supabaseClient) return;
  const { error } = await supabaseClient
    .from('invitations')
    .update({ status: nextStatus })
    .eq('id', id);

  if (error) {
    alert('Impossible de mettre à jour le statut : ' + error.message);
    return;
  }

  exchanges = exchanges.map(item => item.id === id ? { ...item, status: nextStatus } : item);
  renderExchanges();
};

window.openCarnetFromExchange = function(partnerName, exchangeId = null) {
  editingCarnetRef = null;
  linkedExchangeId = exchangeId;
  switchView('carnet');
  if (carnetCreator && carnetForm) {
    carnetForm.reset();
    const formTitle = document.getElementById('carnet-form-title');
    const submitBtn = document.getElementById('btn-submit-carnet');
    if (formTitle) formTitle.textContent = 'Consigner une rencontre réelle (Carnet Croisé)';
    if (submitBtn) submitBtn.textContent = 'Enregistrer le Carnet Croisé';
  }
  const compInput = document.getElementById('c-comp-name');
  if (compInput && partnerName) {
    compInput.value = partnerName;
  }
  const specInput = document.getElementById('c-spec-name');
  if (specInput && currentProfile?.full_name) {
    specInput.value = currentProfile.full_name;
  }
  const cityInput = document.getElementById('c-city');
  if (cityInput && currentProfile?.city) {
    cityInput.value = currentProfile.city;
  }
  const juncInput = document.getElementById('c-junction-code');
  if (juncInput) {
    juncInput.value = generateObjectiveJunctionCode(exchangeId);
  }
  const specVal = document.getElementById('c-spec-validated');
  const compVal = document.getElementById('c-comp-validated');
  if (specVal) specVal.checked = true;
  if (compVal) compVal.checked = false;
  if (carnetCreator) carnetCreator.classList.remove('hidden');
};

async function loadExchanges() {
  if (!supabaseClient) {
    if (exchangesList) {
      exchangesList.innerHTML = `<p class="muted-text" style="grid-column: 1 / -1;">Connectez Supabase pour consulter les propositions d'échange.</p>`;
    }
    return;
  }

  const { data, error } = await supabaseClient
    .from('invitations')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    if (exchangesList) {
      exchangesList.innerHTML = `<p class="muted-text" style="grid-column: 1 / -1;">Impossible de charger les échanges : ${escapeHtml(error.message)}</p>`;
    }
    return;
  }

  exchanges = data || [];
  renderExchanges();
}

if (refreshExchangesBtn) {
  refreshExchangesBtn.addEventListener('click', loadExchanges);
}

if (filterExchangeStatus) {
  filterExchangeStatus.addEventListener('change', renderExchanges);
}

if (filterMyExchanges) {
  filterMyExchanges.addEventListener('change', renderExchanges);
}

// --- 7. GESTION COMPLÈTE DES CARNETS CROISÉS & CONTACT DIRECT ---
const carnetSelector = document.getElementById('carnet-selector');
const carnetSearch = document.getElementById('carnet-search');
const carnetCreator = document.getElementById('carnet-creator');
const toggleCarnetFormBtn = document.getElementById('btn-toggle-carnet-form');
const editCarnetBtn = document.getElementById('btn-edit-carnet');
const cancelCarnetBtn = document.getElementById('btn-cancel-carnet');
const carnetForm = document.getElementById('carnet-form');
const reciprocityStatusEl = document.getElementById('carnet-reciprocity-status');
const toggleCounterpartBtn = document.getElementById('btn-toggle-counterpart');
const counterpartForm = document.getElementById('counterpart-form');
const cpSaveStatus = document.getElementById('cp-save-status');
const contactSpecBtn = document.getElementById('btn-contact-spec');
const contactCompBtn = document.getElementById('btn-contact-comp');

function renderCarnetSheet(carnet) {
  if (!carnet) return;
  currentCarnet = carnet;

  document.getElementById('doc-ref').textContent = `#${carnet.ref_code}`;
  document.getElementById('doc-meta').textContent = `${carnet.city} · ${carnet.period}`;
  document.getElementById('doc-spec-name').textContent = carnet.specialist_name;
  document.getElementById('doc-spec-role').textContent = carnet.specialist_role;
  document.getElementById('doc-comp-name').textContent = carnet.company_name;
  document.getElementById('doc-comp-act').textContent = carnet.company_activity;
  document.getElementById('doc-context').textContent = carnet.context_summary;

  const specAv = document.getElementById('doc-spec-avatar');
  const compAv = document.getElementById('doc-comp-avatar');
  if (specAv) specAv.textContent = getInitials(carnet.specialist_name);
  if (compAv) compAv.textContent = getInitials(carnet.company_name);

  const juncEl = document.getElementById('doc-junction-code');
  if (juncEl) {
    juncEl.textContent = carnet.junction_code
      ? `Code : ${carnet.junction_code}`
      : 'Code : —';
  }

  const likesCountEl = document.getElementById('doc-likes-count');
  const likeBtnEl = document.getElementById('btn-like-carnet');
  const currentLikes = Number(carnet.likes_count || 0);
  if (likesCountEl) likesCountEl.textContent = String(currentLikes);
  if (likeBtnEl) {
    const alreadyLiked = localStorage.getItem(`dd_liked_${carnet.ref_code}`) === '1';
    likeBtnEl.disabled = alreadyLiked;
    likeBtnEl.textContent = alreadyLiked
      ? `Échange salué (${currentLikes})`
      : `Saluer cet échange (${currentLikes})`;
  }

  const specValid = carnet.specialist_validated !== false;
  const compValid = carnet.company_validated !== false;
  const validatedPill = document.getElementById('doc-validated-pill');
  if (validatedPill) {
    if (specValid && compValid) {
      validatedPill.textContent = '✓ Témoignages validés';
      validatedPill.classList.remove('pending');
    } else {
      validatedPill.textContent = '◐ Validation croisée en cours';
      validatedPill.classList.add('pending');
    }
  }

  document.getElementById('doc-m1-author').textContent = `Témoignage de ${carnet.specialist_name}`;
  document.getElementById('doc-m1-target').textContent = carnet.company_name;
  document.getElementById('doc-m1-quote').textContent = `« ${carnet.specialist_review} »`;
  const m1Sign = document.getElementById('doc-m1-sign');
  if (m1Sign) {
    m1Sign.innerHTML = specValid
      ? `✓ Validé · Regard sur <strong>${escapeHtml(carnet.company_name)}</strong>`
      : `En attente de validation · Regard sur <strong>${escapeHtml(carnet.company_name)}</strong>`;
  }

  document.getElementById('doc-m2-author').textContent = `Témoignage de ${carnet.company_name}`;
  document.getElementById('doc-m2-target').textContent = carnet.specialist_name;
  document.getElementById('doc-m2-quote').textContent = `« ${carnet.company_review} »`;
  const m2Sign = document.getElementById('doc-m2-sign');
  if (m2Sign) {
    m2Sign.innerHTML = compValid
      ? `✓ Validé · Regard sur <strong>${escapeHtml(carnet.specialist_name)}</strong>`
      : `En attente de validation · Regard sur <strong>${escapeHtml(carnet.specialist_name)}</strong>`;
  }

  if (reciprocityStatusEl) {
    if (specValid && compValid) {
      reciprocityStatusEl.textContent = 'Réciprocité complète';
    } else if (!compValid) {
      reciprocityStatusEl.textContent = `Attente validation de ${carnet.company_name}`;
    } else {
      reciprocityStatusEl.textContent = `Attente validation de ${carnet.specialist_name}`;
    }
  }

  loadCarnetComments(carnet.ref_code);
}

if (contactSpecBtn) {
  contactSpecBtn.addEventListener('click', () => {
    if (currentCarnet?.specialist_name) {
      openConnectModal(`${currentCarnet.specialist_name} (réf. Carnet #${currentCarnet.ref_code})`);
    }
  });
}

if (contactCompBtn) {
  contactCompBtn.addEventListener('click', () => {
    if (currentCarnet?.company_name) {
      openConnectModal(`${currentCarnet.company_name} (réf. Carnet #${currentCarnet.ref_code})`);
    }
  });
}

function populateCarnetSelector() {
  if (!carnetSelector) return;
  const query = (carnetSearch ? carnetSearch.value : '').trim().toLowerCase();
  const filtered = carnets.filter(c => {
    if (!query) return true;
    const haystack = [
      c.ref_code,
      c.junction_code || '',
      c.city,
      c.period,
      c.specialist_name,
      c.company_name
    ].join(' ').toLowerCase();
    return haystack.includes(query);
  });

  const listToRender = filtered.length > 0 ? filtered : [currentCarnet];
  carnetSelector.innerHTML = listToRender.map(c => `
    <option value="${escapeHtml(c.ref_code)}">
      #${escapeHtml(c.ref_code)} · ${escapeHtml(c.specialist_name)} ⇄ ${escapeHtml(c.company_name)} (${escapeHtml(c.city)})
    </option>
  `).join('');

  if (listToRender.some(c => c.ref_code === currentCarnet.ref_code)) {
    carnetSelector.value = currentCarnet.ref_code;
  } else {
    renderCarnetSheet(listToRender[0]);
    carnetSelector.value = listToRender[0].ref_code;
  }
}

async function loadCarnets() {
  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from('carnets')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data && data.length > 0) {
      carnets = [...data, demoCarnet];
    } else {
      carnets = [demoCarnet];
    }
  }

  const params = new URLSearchParams(window.location.search);
  const requestedRef = params.get('carnet');

  if (requestedRef) {
    const found = carnets.find(c => c.ref_code === requestedRef);
    if (found) {
      currentCarnet = found;
      switchView('carnet');
    }
  } else {
    currentCarnet = carnets[0];
  }

  populateCarnetSelector();
  renderCarnetSheet(currentCarnet);
}

if (carnetSelector) {
  carnetSelector.addEventListener('change', () => {
    const chosen = carnets.find(c => c.ref_code === carnetSelector.value);
    if (chosen) renderCarnetSheet(chosen);
  });
}

if (carnetSearch) {
  carnetSearch.addEventListener('input', populateCarnetSelector);
}

if (toggleCarnetFormBtn && carnetCreator && carnetForm) {
  toggleCarnetFormBtn.addEventListener('click', () => {
    editingCarnetRef = null;
    linkedExchangeId = null;
    carnetForm.reset();
    const juncInput = document.getElementById('c-junction-code');
    if (juncInput) juncInput.value = generateObjectiveJunctionCode();
    const specVal = document.getElementById('c-spec-validated');
    const compVal = document.getElementById('c-comp-validated');
    if (specVal) specVal.checked = true;
    if (compVal) compVal.checked = true;
    const formTitle = document.getElementById('carnet-form-title');
    const submitBtn = document.getElementById('btn-submit-carnet');
    if (formTitle) formTitle.textContent = 'Consigner une rencontre réelle (Carnet Croisé)';
    if (submitBtn) submitBtn.textContent = 'Enregistrer le Carnet Croisé';
    carnetCreator.classList.toggle('hidden');
  });
}

if (editCarnetBtn && carnetCreator) {
  editCarnetBtn.addEventListener('click', () => {
    editingCarnetRef = currentCarnet.ref_code;
    const formTitle = document.getElementById('carnet-form-title');
    const submitBtn = document.getElementById('btn-submit-carnet');
    if (formTitle) formTitle.textContent = `Modifier le Carnet #${currentCarnet.ref_code}`;
    if (submitBtn) submitBtn.textContent = 'Enregistrer les modifications';
    document.getElementById('c-city').value = currentCarnet.city || '';
    document.getElementById('c-period').value = currentCarnet.period || '';
    document.getElementById('c-spec-name').value = currentCarnet.specialist_name || '';
    document.getElementById('c-spec-role').value = currentCarnet.specialist_role || '';
    document.getElementById('c-comp-name').value = currentCarnet.company_name || '';
    document.getElementById('c-comp-act').value = currentCarnet.company_activity || '';
    document.getElementById('c-context').value = currentCarnet.context_summary || '';
    const juncInput = document.getElementById('c-junction-code');
    if (juncInput) juncInput.value = currentCarnet.junction_code || '';
    document.getElementById('c-spec-review').value = currentCarnet.specialist_review || '';
    document.getElementById('c-comp-review').value = currentCarnet.company_review || '';
    const specVal = document.getElementById('c-spec-validated');
    const compVal = document.getElementById('c-comp-validated');
    if (specVal) specVal.checked = currentCarnet.specialist_validated !== false;
    if (compVal) compVal.checked = currentCarnet.company_validated !== false;
    carnetCreator.classList.remove('hidden');
  });
}

if (cancelCarnetBtn && carnetCreator) {
  cancelCarnetBtn.addEventListener('click', () => {
    editingCarnetRef = null;
    linkedExchangeId = null;
    carnetCreator.classList.add('hidden');
  });
}

if (carnetForm) {
  carnetForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const specVal = document.getElementById('c-spec-validated');
    const compVal = document.getElementById('c-comp-validated');
    const rawJunction = document.getElementById('c-junction-code')?.value.trim().toUpperCase() || '';
    const nowIso = new Date().toISOString();
    const specChecked = specVal ? specVal.checked : true;
    const compChecked = compVal ? compVal.checked : true;

    const payload = {
      city: document.getElementById('c-city').value.trim(),
      period: document.getElementById('c-period').value.trim(),
      specialist_name: document.getElementById('c-spec-name').value.trim(),
      specialist_role: document.getElementById('c-spec-role').value.trim(),
      company_name: document.getElementById('c-comp-name').value.trim(),
      company_activity: document.getElementById('c-comp-act').value.trim(),
      context_summary: document.getElementById('c-context').value.trim(),
      junction_code: rawJunction || currentCarnet?.junction_code || generateObjectiveJunctionCode(linkedExchangeId),
      likes_count: editingCarnetRef ? Number(currentCarnet?.likes_count || 0) : 0,
      specialist_review: document.getElementById('c-spec-review').value.trim(),
      company_review: document.getElementById('c-comp-review').value.trim(),
      specialist_validated: specChecked,
      company_validated: compChecked,
      specialist_validated_at: specChecked ? (currentCarnet?.specialist_validated_at || nowIso) : null,
      company_validated_at: compChecked ? (currentCarnet?.company_validated_at || nowIso) : null
    };

    if (editingCarnetRef) {
      const targetRef = editingCarnetRef;
      if (supabaseClient && targetRef !== demoCarnet.ref_code) {
        const { error } = await supabaseClient
          .from('carnets')
          .update({ ...payload, updated_at: nowIso })
          .eq('ref_code', targetRef);

        if (error) {
          alert("Erreur lors de la mise à jour du Carnet : " + error.message);
          return;
        }
      }

      carnets = carnets.map(c => c.ref_code === targetRef ? { ...c, ...payload } : c);
      currentCarnet = carnets.find(c => c.ref_code === targetRef) || currentCarnet;
      editingCarnetRef = null;
      populateCarnetSelector();
      renderCarnetSheet(currentCarnet);
      carnetForm.reset();
      if (carnetCreator) carnetCreator.classList.add('hidden');
      return;
    }

    const randomCode =
      'DD-' +
      new Date().getFullYear() +
      '-' +
      String(Math.floor(100 + Math.random() * 900)) +
      '-' +
      Math.random().toString(36).slice(2, 5).toUpperCase();

    const newCarnet = {
      ref_code: randomCode,
      ...payload,
      user_id: currentUser ? currentUser.id : null,
      exchange_id: linkedExchangeId
    };

    if (supabaseClient) {
      const { error } = await supabaseClient.from('carnets').insert([newCarnet]);
      if (error) {
        alert("Erreur lors de l'enregistrement du Carnet : " + error.message);
        return;
      }
    }

    carnets.unshift(newCarnet);
    currentCarnet = newCarnet;
    linkedExchangeId = null;
    populateCarnetSelector();
    renderCarnetSheet(newCarnet);

    carnetForm.reset();
    if (carnetCreator) carnetCreator.classList.add('hidden');
  });
}

if (toggleCounterpartBtn && counterpartForm) {
  toggleCounterpartBtn.addEventListener('click', () => {
    counterpartForm.classList.toggle('hidden');
    if (cpSaveStatus) cpSaveStatus.textContent = '';
    const cpSide = document.getElementById('cp-side');
    const cpQuote = document.getElementById('cp-quote');
    if (cpSide && cpQuote) {
      cpQuote.value = cpSide.value === 'company'
        ? (currentCarnet.company_review || '')
        : (currentCarnet.specialist_review || '');
    }
  });
}

const cpSideSelect = document.getElementById('cp-side');
if (cpSideSelect) {
  cpSideSelect.addEventListener('change', () => {
    const cpQuote = document.getElementById('cp-quote');
    if (!cpQuote) return;
    cpQuote.value = cpSideSelect.value === 'company'
      ? (currentCarnet.company_review || '')
      : (currentCarnet.specialist_review || '');
  });
}

if (counterpartForm) {
  counterpartForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const side = document.getElementById('cp-side').value;
    const quote = document.getElementById('cp-quote').value.trim();
    if (!quote) return;

    const nowIso = new Date().toISOString();
    const patch = side === 'company'
      ? { company_review: quote, company_validated: true, company_validated_at: nowIso }
      : { specialist_review: quote, specialist_validated: true, specialist_validated_at: nowIso };

    if (supabaseClient && currentCarnet.ref_code !== demoCarnet.ref_code) {
      const { error } = await supabaseClient
        .from('carnets')
        .update({ ...patch, updated_at: nowIso })
        .eq('ref_code', currentCarnet.ref_code);

      if (error) {
        if (cpSaveStatus) cpSaveStatus.textContent = 'Erreur : ' + error.message;
        return;
      }
    }

    currentCarnet = { ...currentCarnet, ...patch };
    carnets = carnets.map(c => c.ref_code === currentCarnet.ref_code ? currentCarnet : c);
    renderCarnetSheet(currentCarnet);

    if (cpSaveStatus) cpSaveStatus.textContent = 'Regard validé et enregistré.';
    setTimeout(() => {
      counterpartForm.classList.add('hidden');
      if (cpSaveStatus) cpSaveStatus.textContent = '';
    }, 1200);
  });
}

const likeCarnetBtn = document.getElementById('btn-like-carnet');
if (likeCarnetBtn) {
  likeCarnetBtn.addEventListener('click', async () => {
    if (!currentCarnet || !currentCarnet.ref_code) return;
    const likeKey = `dd_liked_${currentCarnet.ref_code}`;
    if (localStorage.getItem(likeKey) === '1') return;

    const nextLikes = Number(currentCarnet.likes_count || 0) + 1;

    if (supabaseClient && currentCarnet.ref_code !== demoCarnet.ref_code) {
      const { error } = await supabaseClient
        .from('carnets')
        .update({ likes_count: nextLikes })
        .eq('ref_code', currentCarnet.ref_code);

      if (error) {
        alert("Impossible d'enregistrer votre soutien : " + error.message);
        return;
      }
    }

    localStorage.setItem(likeKey, '1');
    currentCarnet = { ...currentCarnet, likes_count: nextLikes };
    carnets = carnets.map(c => c.ref_code === currentCarnet.ref_code ? currentCarnet : c);
    renderCarnetSheet(currentCarnet);
  });
}

async function loadCarnetComments(carnetRef) {
  const commentsListEl = document.getElementById('carnet-comments-list');
  if (!commentsListEl) return;

  if (!supabaseClient) {
    commentsListEl.innerHTML = `<p class="muted-text">Connectez Supabase pour afficher les échanges.</p>`;
    return;
  }

  const { data, error } = await supabaseClient
    .from('carnet_comments')
    .select('*')
    .eq('carnet_ref', carnetRef)
    .order('created_at', { ascending: true });

  if (error) {
    commentsListEl.innerHTML = `<p class="muted-text">Erreur chargement commentaires : ${escapeHtml(error.message)}</p>`;
    return;
  }

  if (!data || data.length === 0) {
    commentsListEl.innerHTML = `<p class="muted-text">Aucun commentaire sur ce Carnet pour le moment.</p>`;
    return;
  }

  commentsListEl.innerHTML = data.map(comment => {
    const dateLabel = comment.created_at
      ? new Date(comment.created_at).toLocaleString('fr-FR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })
      : '';
    return `
      <div class="comment-bubble">
        <div class="comment-meta">
          <strong>${escapeHtml(comment.author_name || 'Membre')}</strong>${dateLabel ? ` · ${escapeHtml(dateLabel)}` : ''}
        </div>
        <div>${escapeHtml(comment.body || '')}</div>
      </div>
    `;
  }).join('');
}

const carnetCommentForm = document.getElementById('carnet-comment-form');
if (carnetCommentForm) {
  carnetCommentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentCarnet || !currentCarnet.ref_code) return;

    const authorInput = document.getElementById('cc-author');
    const bodyInput = document.getElementById('cc-body');
    const authorName = authorInput ? authorInput.value.trim() : '';
    const bodyText = bodyInput ? bodyInput.value.trim() : '';
    if (!authorName || !bodyText) return;

    if (supabaseClient) {
      const { error } = await supabaseClient.from('carnet_comments').insert([
        {
          carnet_ref: currentCarnet.ref_code,
          author_name: authorName,
          author_user_id: currentUser ? currentUser.id : null,
          body: bodyText
        }
      ]);

      if (error) {
        alert('Erreur lors de la publication du commentaire : ' + error.message);
        return;
      }
    }

    if (bodyInput) bodyInput.value = '';
    await loadCarnetComments(currentCarnet.ref_code);
  });
}

const lookupJunctionBtn = document.getElementById('btn-lookup-junction');
const lookupJunctionInput = document.getElementById('junction-lookup-input');
const lookupJunctionStatus = document.getElementById('junction-lookup-status');

if (lookupJunctionBtn && lookupJunctionInput) {
  lookupJunctionBtn.addEventListener('click', () => {
    const code = lookupJunctionInput.value.trim().toUpperCase();
    if (!code) {
      if (lookupJunctionStatus) lookupJunctionStatus.textContent = 'Saisissez un code de jonction.';
      return;
    }

    const found = carnets.find(c => (c.junction_code || '').trim().toUpperCase() === code);
    if (found) {
      renderCarnetSheet(found);
      if (lookupJunctionStatus) {
        lookupJunctionStatus.textContent = `Carnet #${found.ref_code} chargé (${found.specialist_name} ⇄ ${found.company_name}).`;
      }
      return;
    }

    if (!isValidJunctionFormat(code)) {
      if (lookupJunctionStatus) {
        lookupJunctionStatus.textContent = 'Format de code invalide ou introuvable dans les Carnets enregistrés.';
      }
      return;
    }

    if (lookupJunctionStatus) {
      lookupJunctionStatus.textContent = 'Code valide, mais aucun Carnet enregistré ne porte encore ce code.';
    }
  });
}

// --- 8. MODALE DE PRISE DE CONTACT DIRECTE ---
const connectModal = document.getElementById('connect-modal');
const modalTargetText = document.getElementById('modal-target-text');
const modalContact = document.getElementById('modal-contact');
const modalMessage = document.getElementById('modal-message');

window.openConnectModal = function(targetName) {
  selectedTargetName = targetName;
  if (modalTargetText) modalTargetText.textContent = `Vous proposez un temps d'échange réel avec ${targetName}.`;
  if (modalContact) modalContact.value = currentProfile?.full_name ? `${currentProfile.full_name} · ` : '';
  if (modalMessage) modalMessage.value = '';
  if (connectModal) connectModal.classList.remove('hidden');
};

window.closeConnectModal = function() {
  if (connectModal) connectModal.classList.add('hidden');
};

window.confirmConnect = async function() {
  const contact = modalContact ? modalContact.value.trim() : '';
  const msg = modalMessage ? modalMessage.value.trim() : '';

  if (!contact || !msg) {
    alert('Renseignez votre nom/contact ainsi que quelques mots pour présenter votre rencontre.');
    return;
  }

  if (supabaseClient) {
    const { error } = await supabaseClient.from('invitations').insert([
      {
        target_name: selectedTargetName,
        sender_contact: contact,
        message: msg,
        sender_user_id: currentUser ? currentUser.id : null,
        status: 'en_attente'
      }
    ]);

    if (error) {
      alert("Erreur lors de l'envoi de l'invitation : " + error.message);
      return;
    }
  }

  alert(`Votre invitation d'échange a bien été enregistrée pour ${selectedTargetName} !`);
  window.closeConnectModal();
  loadExchanges();
};

// --- 9. COPIE DU LIEN DIRECT DU CARNET CROISÉ ---
const copyLinkBtn = document.getElementById('btn-copy-link');
if (copyLinkBtn) {
  copyLinkBtn.addEventListener('click', async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?carnet=${encodeURIComponent(currentCarnet.ref_code)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      copyLinkBtn.textContent = 'Lien du Carnet copié !';
      setTimeout(() => {
        copyLinkBtn.textContent = 'Copier le lien';
      }, 2200);
    } catch {
      alert(`Lien du Carnet : ${shareUrl}`);
    }
  });
}

// Initialisation globale
initAuth();
loadListings();
loadCarnets();
loadExchanges();