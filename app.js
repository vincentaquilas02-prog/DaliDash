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
  city: 'Douala',
  period: 'Novembre 2026',
  specialist_name: 'Hélène M.',
  specialist_role: 'Stratégie Commerciale & Distribution',
  company_name: 'Maison Nyambe',
  company_activity: 'Artisanat & Mobilier contemporain · Douala',
  context_summary: 'Échange physique de 2 demi-journées autour de la structuration des partenariats distributeurs et de la présentation catalogue.',
  specialist_review: "Une équipe d'une grande clarté sur son savoir-faire et ses exigences de fabrication. Nos échanges ont été directs, ouverts et constructifs : on sent une structure solide qui sait écouter et transformer rapidement une idée en action concrète.",
  company_review: "Hélène a immédiatement saisi les réalités de notre atelier sans discours théorique inutile. Son regard extérieur sur notre approche commerciale nous a permis d'éclaircir nos priorités en quelques heures d'échange."
};

let listings = [];
let carnets = [demoCarnet];
let exchanges = [];
let currentCarnet = demoCarnet;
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

function getRoleLabel(role) {
  if (role === 'specialiste') return 'Spécialiste de passage';
  if (role === 'talent_local') return 'Talent local disponible';
  return 'Entreprise locale';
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

// --- 2. NAVIGATION ENTRE LES ONGLETS ---
const navButtons = document.querySelectorAll('.nav-btn');
const views = document.querySelectorAll('.view');

function switchView(viewName) {
  navButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });
  views.forEach(view => {
    view.classList.toggle('active', view.id === `view-${viewName}`);
  });
  if (viewName === 'exchanges') {
    loadExchanges();
  }
}

navButtons.forEach(btn => {
  btn.addEventListener('click', () => switchView(btn.dataset.view));
});

// --- 3. COMPTES UTILISATEURS (SUPABASE AUTH + PROFILES) ---
const toggleAuthFormBtn = document.getElementById('btn-toggle-auth-form');
const authForm = document.getElementById('auth-form');
const authLoggedOut = document.getElementById('auth-logged-out');
const authLoggedIn = document.getElementById('auth-logged-in');
const authStatus = document.getElementById('auth-status');
const signupBtn = document.getElementById('btn-signup');
const logoutBtn = document.getElementById('btn-logout');
const userDisplayName = document.getElementById('user-display-name');
const userDisplayRole = document.getElementById('user-display-role');
const userDisplayMeta = document.getElementById('user-display-meta');
const toggleProfileEditBtn = document.getElementById('btn-toggle-profile-edit');
const profileEditForm = document.getElementById('profile-edit-form');
const profileSaveStatus = document.getElementById('profile-save-status');

if (toggleAuthFormBtn && authForm) {
  toggleAuthFormBtn.addEventListener('click', () => {
    authForm.classList.toggle('hidden');
  });
}

if (toggleProfileEditBtn && profileEditForm) {
  toggleProfileEditBtn.addEventListener('click', () => {
    profileEditForm.classList.toggle('hidden');
    if (profileSaveStatus) profileSaveStatus.textContent = '';
  });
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
  if (!authLoggedOut || !authLoggedIn) return;

  if (currentUser) {
    authLoggedOut.classList.add('hidden');
    authLoggedIn.classList.remove('hidden');

    const displayName = currentProfile?.full_name || currentUser.email || 'Membre';
    const role = currentProfile?.role || 'talent_local';
    const city = currentProfile?.city || '';
    const specialty = currentProfile?.specialty || '';

    userDisplayName.textContent = displayName;
    userDisplayRole.textContent = getRoleLabel(role);
    userDisplayRole.className = `badge ${getRoleBadgeClass(role)}`;

    if (userDisplayMeta) {
      const parts = [city, specialty].filter(Boolean);
      userDisplayMeta.textContent = parts.length > 0 ? `· ${parts.join(' · ')}` : '';
    }

    const profCityInput = document.getElementById('prof-city');
    const profSpecInput = document.getElementById('prof-specialty');
    if (profCityInput) profCityInput.value = city;
    if (profSpecInput) profSpecInput.value = specialty;

    applyProfileToForm();
  } else {
    authLoggedOut.classList.remove('hidden');
    authLoggedIn.classList.add('hidden');
    if (profileEditForm) profileEditForm.classList.add('hidden');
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
      profileEditForm.classList.add('hidden');
      if (profileSaveStatus) profileSaveStatus.textContent = '';
    }, 1200);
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
    }
  });
}

if (authForm) {
  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!supabaseClient) return;

    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;
    authStatus.textContent = 'Connexion en cours...';

    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      authStatus.textContent = 'Erreur de connexion : ' + error.message;
      return;
    }

    currentUser = data.user;
    await fetchOrCreateProfile(currentUser);
    authForm.classList.add('hidden');
    authForm.reset();
    authStatus.textContent = '';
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
      authStatus.textContent = 'Renseignez votre e-mail et un mot de passe (6 caractères minimum).';
      return;
    }

    authStatus.textContent = 'Création du compte en cours...';
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, role } }
    });

    if (error) {
      authStatus.textContent = 'Erreur d’inscription : ' + error.message;
      return;
    }

    if (data.user && data.session) {
      currentUser = data.user;
      await fetchOrCreateProfile(currentUser, fullName, role);
      authForm.classList.add('hidden');
      authForm.reset();
      authStatus.textContent = '';
    } else {
      authStatus.textContent = 'Compte créé ! Vérifiez votre boîte mail si la confirmation par e-mail est activée, puis connectez-vous.';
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
  });
}

// --- 4. CHARGEMENT ET AFFICHAGE DES CRÉNEAUX ---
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
const filterRole = document.getElementById('filter-role');
const filterCity = document.getElementById('filter-city');

function renderListings() {
  const roleValue = filterRole.value;
  const cityValue = filterCity.value.trim().toLowerCase();

  const filtered = listings.filter(item => {
    const matchRole = roleValue === 'all' || item.role === roleValue;
    const matchCity = !cityValue || (item.city && item.city.toLowerCase().includes(cityValue));
    return matchRole && matchCity;
  });

  if (filtered.length === 0) {
    listingsGrid.innerHTML = `
      <p style="color: var(--muted); grid-column: 1 / -1;">
        Aucun créneau disponible ne correspond à ce filtre pour le moment.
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
          <span class="card-location">${escapeHtml(item.city)} · ${escapeHtml(item.dates)}</span>
        </div>
        <h3>${safeName} — ${escapeHtml(item.specialty)}</h3>
        <p class="card-desc">${escapeHtml(item.bio)}</p>
        <div class="card-footer">
          <span class="card-topic">Sujet : ${escapeHtml(item.topic)}</span>
          <button class="btn-outline" onclick="openConnectModal('${safeJsName}')">
            Proposer un échange
          </button>
        </div>
      </article>
    `;
  }).join('');
}

filterRole.addEventListener('change', renderListings);
filterCity.addEventListener('input', renderListings);

// --- 5. PUBLICATION D'UN CRÉNEAU ---
const publishForm = document.getElementById('publish-form');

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

// --- 6. MES ÉCHANGES (INVITATIONS + STATUTS) ---
const exchangesList = document.getElementById('exchanges-list');
const refreshExchangesBtn = document.getElementById('btn-refresh-exchanges');
const filterExchangeStatus = document.getElementById('filter-exchange-status');

function renderExchanges() {
  if (!exchangesList) return;
  const statusFilter = filterExchangeStatus ? filterExchangeStatus.value : 'all';

  const visibleExchanges = exchanges.filter(inv => {
    const st = inv.status || 'en_attente';
    return statusFilter === 'all' || st === statusFilter;
  });

  if (visibleExchanges.length === 0) {
    exchangesList.innerHTML = `<p style="color: var(--muted); grid-column: 1 / -1;">Aucune proposition d'échange ne correspond à ce filtre.</p>`;
    return;
  }

  exchangesList.innerHTML = visibleExchanges.map(inv => {
    const st = inv.status || 'en_attente';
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
          <button type="button" class="btn-outline" onclick="openCarnetFromExchange('${escapeHtml((inv.target_name || '').replace(/'/g, "\\'"))}')">
            Rédiger un Carnet
          </button>
        </div>
      </article>
    `;
  }).join('');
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

window.openCarnetFromExchange = function(partnerName) {
  switchView('carnet');
  if (carnetCreator) {
    carnetCreator.classList.remove('hidden');
  }
  const compInput = document.getElementById('c-comp-name');
  if (compInput && partnerName && !compInput.value.trim()) {
    compInput.value = partnerName;
  }
  const specInput = document.getElementById('c-spec-name');
  if (specInput && currentProfile?.full_name && !specInput.value.trim()) {
    specInput.value = currentProfile.full_name;
  }
};

async function loadExchanges() {
  if (!exchangesList) return;
  if (!supabaseClient) {
    exchangesList.innerHTML = `<p style="color: var(--muted); grid-column: 1 / -1;">Connectez Supabase pour consulter les propositions d'échange.</p>`;
    return;
  }

  const { data, error } = await supabaseClient
    .from('invitations')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    exchangesList.innerHTML = `<p style="color: var(--muted); grid-column: 1 / -1;">Impossible de charger les échanges : ${escapeHtml(error.message)}</p>`;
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

// --- 7. GESTION DES CARNETS CROISÉS ---
const carnetSelector = document.getElementById('carnet-selector');
const carnetCreator = document.getElementById('carnet-creator');
const toggleCarnetFormBtn = document.getElementById('btn-toggle-carnet-form');
const cancelCarnetBtn = document.getElementById('btn-cancel-carnet');
const carnetForm = document.getElementById('carnet-form');

function renderCarnetSheet(carnet) {
  currentCarnet = carnet;
  document.getElementById('doc-ref').textContent = `#${carnet.ref_code}`;
  document.getElementById('doc-meta').textContent = `${carnet.city} · ${carnet.period}`;
  document.getElementById('doc-spec-name').textContent = carnet.specialist_name;
  document.getElementById('doc-spec-role').textContent = carnet.specialist_role;
  document.getElementById('doc-comp-name').textContent = carnet.company_name;
  document.getElementById('doc-comp-act').textContent = carnet.company_activity;
  document.getElementById('doc-context').textContent = carnet.context_summary;

  document.getElementById('doc-m1-author').textContent = `Regard de ${carnet.specialist_name}`;
  document.getElementById('doc-m1-target').textContent = `sur ${carnet.company_name}`;
  document.getElementById('doc-m1-quote').textContent = `« ${carnet.specialist_review} »`;

  document.getElementById('doc-m2-author').textContent = `Regard de ${carnet.company_name}`;
  document.getElementById('doc-m2-target').textContent = `sur ${carnet.specialist_name}`;
  document.getElementById('doc-m2-quote').textContent = `« ${carnet.company_review} »`;
}

function populateCarnetSelector() {
  carnetSelector.innerHTML = carnets.map(c => `
    <option value="${escapeHtml(c.ref_code)}">
      #${escapeHtml(c.ref_code)} · ${escapeHtml(c.specialist_name)} ⇄ ${escapeHtml(c.company_name)} (${escapeHtml(c.city)})
    </option>
  `).join('');
  carnetSelector.value = currentCarnet.ref_code;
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

carnetSelector.addEventListener('change', () => {
  const chosen = carnets.find(c => c.ref_code === carnetSelector.value);
  if (chosen) {
    renderCarnetSheet(chosen);
  }
});

toggleCarnetFormBtn.addEventListener('click', () => {
  carnetCreator.classList.toggle('hidden');
});

cancelCarnetBtn.addEventListener('click', () => {
  carnetCreator.classList.add('hidden');
});

carnetForm.addEventListener('submit', async (e) => {
  e.preventDefault();

 const randomCode =
  'DD-' +
  new Date().getFullYear() +
  '-' +
  String(Math.floor(100 + Math.random() * 900)) +
  '-' +
  Math.random().toString(36).slice(2, 5).toUpperCase();
  const newCarnet = {
    ref_code: randomCode,
    city: document.getElementById('c-city').value.trim(),
    period: document.getElementById('c-period').value.trim(),
    specialist_name: document.getElementById('c-spec-name').value.trim(),
    specialist_role: document.getElementById('c-spec-role').value.trim(),
    company_name: document.getElementById('c-comp-name').value.trim(),
    company_activity: document.getElementById('c-comp-act').value.trim(),
    context_summary: document.getElementById('c-context').value.trim(),
    specialist_review: document.getElementById('c-spec-review').value.trim(),
    company_review: document.getElementById('c-comp-review').value.trim()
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
  populateCarnetSelector();
  renderCarnetSheet(newCarnet);

  carnetForm.reset();
  carnetCreator.classList.add('hidden');
});

// --- 8. MODALE DE PRISE DE CONTACT ---
const connectModal = document.getElementById('connect-modal');
const modalTargetText = document.getElementById('modal-target-text');
const modalContact = document.getElementById('modal-contact');
const modalMessage = document.getElementById('modal-message');

window.openConnectModal = function(targetName) {
  selectedTargetName = targetName;
  modalTargetText.textContent = `Vous proposez un temps d'échange physique avec ${targetName}.`;
  modalContact.value = currentProfile?.full_name ? `${currentProfile.full_name} · ` : '';
  modalMessage.value = '';
  connectModal.classList.remove('hidden');
};

window.closeConnectModal = function() {
  connectModal.classList.add('hidden');
};

window.confirmConnect = async function() {
  const contact = modalContact.value.trim();
  const msg = modalMessage.value.trim();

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
  closeConnectModal();
  if (document.getElementById('view-exchanges')?.classList.contains('active')) {
    loadExchanges();
  }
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