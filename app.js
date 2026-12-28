(() => {
  'use strict';
  const STORAGE_KEY = 'ultron-list-data-v1';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0);
  const safeText = value => String(value ?? '');
  const makeId = () => globalThis.crypto?.randomUUID?.() || `list-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const now = () => new Date().toISOString();
  let state;
  let toastTimer;
  let installPrompt = null;

  function freshList(name = 'Minha lista') {
    return { id: makeId(), name, items: [], createdAt: now(), updatedAt: now(), completed: false };
  }
  function normalize(data) {
    if (!data || !Array.isArray(data.lists)) throw new Error('Formato de dados inválido');
    const lists = data.lists.filter(list => list && typeof list.id === 'string').map(list => ({
      id: list.id, name: safeText(list.name).slice(0, 48) || 'Minha lista',
      items: Array.isArray(list.items) ? list.items.filter(item => item && typeof item.id === 'string').map(item => ({
        id: item.id, name: safeText(item.name).slice(0, 70), quantity: Math.max(1, Number(item.quantity) || 1),
        category: safeText(item.category) || 'Outros', price: Math.max(0, Number(item.price) || 0), bought: Boolean(item.bought)
      })) : [],
      createdAt: list.createdAt || now(), updatedAt: list.updatedAt || now(), completed: Boolean(list.completed)
    }));
    const activeId = lists.some(list => list.id === data.activeId) ? data.activeId : (lists[0]?.id || null);
    return { lists, activeId };
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return normalize(JSON.parse(raw));
    } catch (error) {
      console.warn('Não foi possível ler os dados locais. Uma lista nova será iniciada.', error);
    }
    const initial = freshList('Compras da semana');
    return { lists: [initial], activeId: initial.id };
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      $('#save-status').innerHTML = '<i></i> Salvamento automático';
    } catch (error) {
      console.error('Falha ao salvar listas:', error);
      $('#save-status').textContent = 'Falha ao salvar';
      notify('Não foi possível salvar. Verifique o espaço disponível no navegador.');
    }
  }
  const activeList = () => state.lists.find(list => list.id === state.activeId) || null;
  function touch(list) { list.updatedAt = now(); save(); }
  function notify(message) {
    const toast = $('#toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }
  function showView(view) {
    const library = view === 'library';
    $('#list-view').classList.toggle('active', !library);
    $('#library-view').classList.toggle('active', library);
    $$('.nav-link').forEach(button => button.classList.toggle('active', button.dataset.view === view));
    $('#breadcrumb').textContent = library ? 'HISTÓRICO' : 'MINHA LISTA';
    if (library) renderLibrary();
    else renderList();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  let activeCategory = 'Todas';
  function renderCategoryFilters(list) {
    const host = $('#category-filters');
    if (!host) return;
    const categories = ['Todas', ...new Set(list.items.map(item => item.category || 'Outros'))];
    if (!categories.includes(activeCategory)) activeCategory = 'Todas';
    host.replaceChildren();
    categories.forEach(category => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `category-chip${category === activeCategory ? ' active' : ''}`;
      button.textContent = category;
      button.setAttribute('aria-pressed', String(category === activeCategory));
      button.addEventListener('click', () => { activeCategory = category; renderList(); });
      host.append(button);
    });
  }
  function renderList() {
    const list = activeList();
    if (!list) return;
    $('#list-title').value = list.name;
    const bought = list.items.filter(item => item.bought).length;
    const total = list.items.length;
    const percent = total ? Math.round(bought / total * 100) : 0;
    $('#progress-label').textContent = `${bought} de ${total} itens comprados`;
    $('#progress-percent').textContent = `${percent}%`;
    $('#progress-fill').style.width = `${percent}%`;
    $('#item-count').textContent = total;
    $('#total-price').textContent = money(list.items.reduce((sum, item) => sum + item.price * item.quantity, 0));
    $('#library-count').textContent = state.lists.length;
    $('#finish-list-button').textContent = list.completed ? 'Reabrir lista ↗' : 'Concluir lista ↗';
    $('#finish-list-button').disabled = total === 0 && !list.completed;

    renderCategoryFilters(list);
    const filter = $('#item-filter').value;
    const query = $('#item-search').value.trim().toLocaleLowerCase('pt-BR');
    const visible = list.items.filter(item => {
      const matchesStatus = filter === 'all' || (filter === 'bought' ? item.bought : !item.bought);
      const matchesCategory = activeCategory === 'Todas' || item.category === activeCategory;
      const matchesSearch = !query || item.name.toLocaleLowerCase('pt-BR').includes(query);
      return matchesStatus && matchesCategory && matchesSearch;
    });

    $('#visible-count').textContent = visible.length;
    const host = $('#items-list');
    host.replaceChildren();
    visible.forEach(item => {
      const card = document.createElement('article');
      card.className = `product-card${item.bought ? ' is-bought' : ''}`;

      const head = document.createElement('div');
      head.className = 'product-card-head';
      const symbol = document.createElement('span');
      symbol.className = 'product-symbol';
      symbol.textContent = safeText(item.name).trim().charAt(0).toLocaleUpperCase('pt-BR') || '•';
      symbol.setAttribute('aria-hidden', 'true');
      const category = document.createElement('span');
      category.className = 'product-category';
      category.textContent = item.category;
      head.append(symbol, category);

      const name = document.createElement('h3');
      name.className = 'product-card-name';
      name.textContent = item.name;

      const meta = document.createElement('div');
      meta.className = 'product-card-meta';
      const quantity = document.createElement('span');
      quantity.textContent = `Quantidade: ${item.quantity}`;
      const unitPrice = document.createElement('span');
      unitPrice.textContent = item.price ? `${money(item.price)} / un.` : 'Preço não informado';
      meta.append(quantity, unitPrice);

      const price = document.createElement('div');
      price.className = 'product-card-price';
      price.textContent = item.price ? money(item.price * item.quantity) : 'A definir';
      const priceNote = document.createElement('small');
      priceNote.textContent = item.price ? 'TOTAL DO ITEM' : 'TOTAL DO ITEM';
      price.append(priceNote);

      const actions = document.createElement('div');
      actions.className = 'product-card-actions';
      const toggle = document.createElement('label');
      toggle.className = 'buy-toggle';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = item.bought;
      check.setAttribute('aria-label', `Marcar ${item.name} como ${item.bought ? 'pendente' : 'comprado'}`);
      check.addEventListener('change', () => {
        item.bought = check.checked;
        touch(list);
        renderList();
      });
      const toggleText = document.createElement('span');
      toggleText.textContent = item.bought ? 'Comprado' : 'Marcar';
      toggle.append(check, toggleText);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'delete-item';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Excluir ${item.name}`);
      remove.addEventListener('click', () => {
        list.items = list.items.filter(entry => entry.id !== item.id);
        touch(list);
        renderList();
      });

      actions.append(toggle, remove);
      card.append(head, name, meta, price, actions);
      host.append(card);
    });

    $('#empty-state').classList.toggle('visible', visible.length === 0);
    if (total === 0) {
      $('#empty-state h3').textContent = 'Sua lista está pronta para começar.';
      $('#empty-state p').textContent = 'Adicione um produto acima. Ele aparecerá aqui para você acompanhar durante as compras.';
    } else {
      $('#empty-state h3').textContent = 'Nenhum produto encontrado.';
      $('#empty-state p').textContent = 'Altere a busca ou os filtros para ver seus produtos.';
    }
  }
  function renderLibrary() {
    const query = $('#library-search').value.trim().toLocaleLowerCase('pt-BR');
    const lists = [...state.lists].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .filter(list => list.name.toLocaleLowerCase('pt-BR').includes(query));
    $('#library-total').textContent = state.lists.length;
    $('#library-count').textContent = state.lists.length;
    $('#library-grid').replaceChildren();
    lists.forEach(list => {
      const bought = list.items.filter(item => item.bought).length;
      const card = document.createElement('article'); card.className = 'library-card';
      const top = document.createElement('div'); top.className = 'library-card-top';
      const icon = document.createElement('span'); icon.className = 'library-card-icon'; icon.textContent = '▤';
      const status = document.createElement('span'); status.className = `status-pill${list.completed ? ' done' : ''}`; status.textContent = list.completed ? 'Concluída' : 'Em andamento';
      top.append(icon, status);
      const title = document.createElement('h3'); title.textContent = list.name;
      const date = document.createElement('p'); date.textContent = `Atualizada em ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(list.updatedAt))}`;
      const stats = document.createElement('div'); stats.className = 'library-stats';
      const itemStat = document.createElement('span'); itemStat.innerHTML = `<strong>${list.items.length}</strong> produtos`;
      const boughtStat = document.createElement('span'); boughtStat.innerHTML = `<strong>${bought}</strong> comprados`;
      stats.append(itemStat, boughtStat);
      const actions = document.createElement('div'); actions.className = 'library-actions';
      const open = document.createElement('button'); open.className = 'open-list'; open.textContent = 'Abrir lista'; open.addEventListener('click', () => { state.activeId = list.id; save(); showView('list'); });
      const duplicate = document.createElement('button'); duplicate.textContent = 'Duplicar'; duplicate.addEventListener('click', () => { const copy = structuredClone(list); copy.id = makeId(); copy.name = `${list.name} (cópia)`.slice(0,48); copy.createdAt = now(); copy.updatedAt = now(); copy.completed = false; copy.items = copy.items.map(item => ({...item, id: makeId(), bought: false})); state.lists.unshift(copy); state.activeId = copy.id; save(); renderLibrary(); notify('Lista duplicada com sucesso.'); });
      const remove = document.createElement('button'); remove.className = 'delete-list'; remove.textContent = '×'; remove.setAttribute('aria-label', `Excluir lista ${list.name}`); remove.addEventListener('click', () => { if (!window.confirm(`Excluir a lista "${list.name}"? Esta ação não pode ser desfeita.`)) return; state.lists = state.lists.filter(entry => entry.id !== list.id); if (!state.lists.length) { const created = freshList(); state.lists.push(created); state.activeId = created.id; } else if (state.activeId === list.id) state.activeId = state.lists[0].id; save(); renderLibrary(); notify('Lista excluída.'); });
      actions.append(open, duplicate, remove); card.append(top, title, date, stats, actions); $('#library-grid').append(card);
    });
    $('#library-empty').classList.toggle('visible', lists.length === 0);
    $('#library-empty h3').textContent = state.lists.length === 0 ? 'Sua biblioteca está vazia' : 'Nenhuma lista encontrada';
    $('#library-empty p').textContent = state.lists.length === 0 ? 'Quando você criar listas, elas aparecerão aqui.' : 'Tente outro termo de busca.';
    $('#first-list-button').style.display = state.lists.length === 0 ? '' : 'none';
  }
  function createList() {
    const name = window.prompt('Qual será o nome da nova lista?', 'Compras do mês');
    if (name === null) return;
    const clean = name.trim().slice(0,48);
    if (!clean) { notify('Digite um nome para sua lista.'); return; }
    const list = freshList(clean); state.lists.unshift(list); state.activeId = list.id; activeCategory = 'Todas'; save(); $('#item-filter').value = 'all'; $('#item-search').value = ''; showView('list'); $('#product-name').focus(); notify('Nova lista criada.');
  }
  function bind() {
    $$('.nav-link').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
    $('#new-list-button').addEventListener('click', createList);
    $('#library-new-button').addEventListener('click', createList);
    $('#first-list-button').addEventListener('click', createList);
    $('#list-title').addEventListener('change', event => { const list = activeList(); const name = event.target.value.trim().slice(0,48); if (!name) { event.target.value = list.name; notify('O nome da lista não pode ficar vazio.'); return; } list.name = name; touch(list); });
    $('#add-item-form').addEventListener('submit', event => {
      event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); const name = safeText(data.get('name')).trim();
      if (!name) { $('#product-name').focus(); return; }
      const quantity = Math.max(1, Math.min(999, Math.floor(Number(data.get('quantity')) || 1)));
      const priceRaw = safeText(data.get('price')).trim(); const price = priceRaw === '' ? 0 : Number(priceRaw);
      if (!Number.isFinite(price) || price < 0) { notify('Informe um preço válido.'); return; }
      const list = activeList(); list.items.push({ id: makeId(), name, quantity, category: safeText(data.get('category')), price, bought: false }); touch(list); form.reset(); $('#product-quantity').value = '1'; $('#item-search').value = ''; activeCategory = 'Todas'; $('#item-filter').value = 'all'; $('#product-name').focus(); renderList();
    });
    $('#item-filter').addEventListener('change', renderList);
    $('#item-search').addEventListener('input', renderList);
    $('#clear-bought-button').addEventListener('click', () => { const list = activeList(); const count = list.items.filter(item => item.bought).length; if (!count) { notify('Não há produtos comprados para remover.'); return; } list.items = list.items.filter(item => !item.bought); activeCategory = 'Todas'; touch(list); renderList(); notify(`${count} produto(s) removido(s).`); });
    $('#finish-list-button').addEventListener('click', () => { const list = activeList(); if (!list.items.length && !list.completed) return; list.completed = !list.completed; touch(list); renderList(); notify(list.completed ? 'Lista concluída e guardada na biblioteca.' : 'Lista reaberta.'); });
    $('#library-search').addEventListener('input', renderLibrary);
    $('#recover-button').addEventListener('click', () => window.location.reload());
    window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; $('#install-button').hidden = false; });
    $('#install-button').addEventListener('click', async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('#install-button').hidden = true; });
    window.addEventListener('appinstalled', () => notify('Ultron List instalado com sucesso.'));
    window.addEventListener('error', event => { console.error(event.error || event.message); $('#error-overlay').hidden = false; });
    window.addEventListener('unhandledrejection', event => { console.error(event.reason); $('#error-overlay').hidden = false; });
  }
  function start() {
    state = load(); if (!state.lists.length) { const list = freshList('Compras da semana'); state.lists.push(list); state.activeId = list.id; }
    bind(); save(); renderList();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw-premium.js').catch(error => console.warn('Service worker indisponível:', error));
    }
  }
  try { start(); } catch (error) { console.error('Falha ao iniciar Ultron List:', error); $('#error-overlay').hidden = false; }
})();