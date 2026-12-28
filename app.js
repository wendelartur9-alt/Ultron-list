(() => {
  'use strict';
  const STORAGE_KEY = 'ultron-list-data-v1';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0);
  const safeText = value => String(value ?? '');
  const makeId = () => globalThis.crypto?.randomUUID?.() || `list-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const now = () => new Date().toISOString();
  const CATEGORY_NAMES = ['Mercearia','Hortifruti','Limpeza','Higiene','Bebidas','Padaria','Frios e laticínios','Outros'];
  let state;
  let toastTimer;
  let installPrompt = null;
  let activeCategory = 'Todas';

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
      console.warn('Não foi possível ler os dados locais.', error);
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
    $('#breadcrumb').textContent = library ? 'HISTÓRICO' : 'LISTA DE COMPRAS';
    if (library) renderLibrary();
    else renderList();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderCategoryFilters(list) {
    const host = $('#category-filters');
    const allCategories = ['Todas', ...CATEGORY_NAMES, ...new Set(list.items.map(item => item.category).filter(category => category && !CATEGORY_NAMES.includes(category)))];
    if (!allCategories.includes(activeCategory)) activeCategory = 'Todas';
    host.replaceChildren();
    allCategories.forEach(category => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `category-chip${category === activeCategory ? ' active' : ''}`;
      chip.textContent = category === 'Frios e laticínios' ? 'Frios' : category;
      chip.setAttribute('aria-pressed', String(category === activeCategory));
      chip.addEventListener('click', () => { activeCategory = category; renderList(); });
      host.append(chip);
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
      const row = document.createElement('article');
      row.className = `shopping-row${item.bought ? ' is-bought' : ''}`;
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.className = 'item-check';
      check.checked = item.bought;
      check.setAttribute('aria-label', `Marcar ${item.name} como ${item.bought ? 'pendente' : 'comprado'}`);
      check.addEventListener('change', () => {
        item.bought = check.checked;
        touch(list);
        renderList();
      });

      const main = document.createElement('div');
      main.className = 'item-main';
      const name = document.createElement('div');
      name.className = 'item-name';
      name.textContent = item.name;
      const meta = document.createElement('div');
      meta.className = 'item-meta';
      const quantity = document.createElement('span');
      quantity.textContent = `Qtd. ${item.quantity}`;
      const category = document.createElement('span');
      category.className = 'item-category';
      category.textContent = item.category;
      meta.append(quantity, category);
      main.append(name, meta);

      const price = document.createElement('div');
      price.className = 'item-price';
      const priceValue = document.createElement('span');
      priceValue.textContent = item.price ? money(item.price * item.quantity) : '—';
      const priceCaption = document.createElement('small');
      priceCaption.textContent = item.price ? 'TOTAL' : 'SEM PREÇO';
      price.append(priceValue, priceCaption);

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
      row.append(check, main, price, remove);
      host.append(row);
    });

    $('#empty-state').classList.toggle('visible', visible.length === 0);
    if (total === 0) {
      $('#empty-state h3').textContent = 'Sua lista está vazia';
      $('#empty-state p').textContent = 'Adicione o primeiro produto no campo acima para começar.';
    } else {
      $('#empty-state h3').textContent = 'Nenhum produto encontrado';
      $('#empty-state p').textContent = 'Altere a busca ou os filtros para encontrar seus produtos.';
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
    $('#library-empty h3').textContent = state.lists.length === 0 ? 'Nenhuma lista salva' : 'Nenhuma lista encontrada';
    $('#library-empty p').textContent = state.lists.length === 0 ? 'As listas que você criar aparecerão aqui.' : 'Tente outro termo de busca.';
    $('#first-list-button').style.display = state.lists.length === 0 ? '' : 'none';
  }

  function createList() {
    const name = window.prompt('Qual será o nome da nova lista?', 'Compras do mês');
    if (name === null) return;
    const clean = name.trim().slice(0,48);
    if (!clean) { notify('Digite um nome para sua lista.'); return; }
    const list = freshList(clean);
    state.lists.unshift(list);
    state.activeId = list.id;
    activeCategory = 'Todas';
    save();
    $('#item-filter').value = 'all';
    $('#item-search').value = '';
    showView('list');
    $('#product-name').focus();
    notify('Nova lista criada.');
  }

  function bind() {
    $$('.nav-link').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
    $('#new-list-button').addEventListener('click', createList);
    $('#library-new-button').addEventListener('click', createList);
    $('#first-list-button').addEventListener('click', createList);
    $('#list-title').addEventListener('change', event => {
      const list = activeList();
      const name = event.target.value.trim().slice(0,48);
      if (!name) { event.target.value = list.name; notify('O nome da lista não pode ficar vazio.'); return; }
      list.name = name; touch(list);
    });
    $('#add-item-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      const name = safeText(data.get('name')).trim();
      if (!name) { $('#product-name').focus(); return; }
      const quantity = Math.max(1, Math.min(999, Math.floor(Number(data.get('quantity')) || 1)));
      const priceRaw = safeText(data.get('price')).trim();
      const price = priceRaw === '' ? 0 : Number(priceRaw);
      if (!Number.isFinite(price) || price < 0) { notify('Informe um preço válido.'); return; }
      const list = activeList();
      list.items.push({ id: makeId(), name, quantity, category: safeText(data.get('category')), price, bought: false });
      touch(list);
      form.reset();
      $('#product-quantity').value = '1';
      $('#item-search').value = '';
      activeCategory = 'Todas';
      $('#item-filter').value = 'all';
      $('#product-name').focus();
      renderList();
    });
    $('#item-filter').addEventListener('change', renderList);
    $('#item-search').addEventListener('input', renderList);
    $('#clear-bought-button').addEventListener('click', () => {
      const list = activeList();
      const count = list.items.filter(item => item.bought).length;
      if (!count) { notify('Não há produtos comprados para remover.'); return; }
      list.items = list.items.filter(item => !item.bought);
      activeCategory = 'Todas';
      touch(list); renderList(); notify(`${count} produto(s) removido(s).`);
    });
    $('#finish-list-button').addEventListener('click', () => {
      const list = activeList();
      if (!list.items.length && !list.completed) return;
      list.completed = !list.completed;
      touch(list); renderList();
      notify(list.completed ? 'Lista concluída e guardada no histórico.' : 'Lista reaberta.');
    });
    $('#library-search').addEventListener('input', renderLibrary);
    $('#recover-button').addEventListener('click', () => window.location.reload());
    window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; $('#install-button').hidden = false; });
    $('#install-button').addEventListener('click', async () => {
      if (!installPrompt) return;
      installPrompt.prompt(); await installPrompt.userChoice;
      installPrompt = null; $('#install-button').hidden = true;
    });
    window.addEventListener('appinstalled', () => notify('Ultron List instalado com sucesso.'));
    window.addEventListener('error', event => { console.error(event.error || event.message); $('#error-overlay').hidden = false; });
    window.addEventListener('unhandledrejection', event => { console.error(event.reason); $('#error-overlay').hidden = false; });
  }

  function start() {
    state = load();
    if (!state.lists.length) {
      const list = freshList('Compras da semana');
      state.lists.push(list); state.activeId = list.id;
    }
    bind();
    save();
    renderList();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Service worker indisponível:', error));
    }
  }
  try { start(); } catch (error) {
    console.error('Falha ao iniciar Ultron List:', error);
    $('#error-overlay').hidden = false;
  }
})();