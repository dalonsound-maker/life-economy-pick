/* AutoRemote — client-side search, filters, tags, and featured-listing modal */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Featured listing modal (works on every page)
  ------------------------------------------------------------------------ */
  var modal = document.getElementById('featured-modal');
  var lastFocus = null;

  document.addEventListener('click', function (event) {
    var opener = event.target.closest('[data-open-featured]');
    if (opener) {
      event.preventDefault();
      if (!modal) return;
      lastFocus = opener;
      if (typeof modal.showModal === 'function') {
        if (!modal.open) modal.showModal();
      } else {
        modal.setAttribute('open', '');
      }
      return;
    }
    var closer = event.target.closest('[data-close-modal]');
    if (closer && modal) {
      if (typeof modal.close === 'function') modal.close();
      else modal.removeAttribute('open');
    }
  });

  if (modal) {
    modal.addEventListener('click', function (event) {
      if (event.target === modal) {
        if (typeof modal.close === 'function') modal.close();
      }
    });
    modal.addEventListener('close', function () {
      if (lastFocus && typeof lastFocus.focus === 'function') {
        lastFocus.focus({ preventScroll: true });
      }
    });
  }

  /* ------------------------------------------------------------------------
     Directory
  ------------------------------------------------------------------------ */
  var grid = document.getElementById('job-grid');
  var dataEl = document.getElementById('jobs-data');
  if (!grid || !dataEl) return;

  var JOBS = [];
  try {
    JOBS = JSON.parse(dataEl.textContent || '[]');
  } catch (err) {
    JOBS = [];
  }
  if (!Array.isArray(JOBS)) JOBS = [];

  var prefix = grid.getAttribute('data-prefix') || '';
  var searchInput = document.getElementById('search-input');
  var searchClear = document.getElementById('search-clear');
  var sortSelect = document.getElementById('sort-select');
  var resultsCount = document.getElementById('results-count');
  var emptyState = document.getElementById('empty-state');
  var activeBar = document.getElementById('active-filter-bar');
  var activeTagLabel = document.getElementById('active-tag-label');
  var clearFiltersBtn = document.getElementById('clear-filters');
  var clearTagBtn = document.getElementById('clear-tag');
  var emptyClearBtn = document.getElementById('empty-clear');
  var categoryBoxes = Array.prototype.slice.call(document.querySelectorAll('[data-filter-category]'));
  var typeBoxes = Array.prototype.slice.call(document.querySelectorAll('[data-filter-type]'));

  var promoSource = grid.querySelector('[data-promo-card]');
  var promoMarkup = promoSource ? promoSource.cloneNode(true) : null;

  var state = {
    query: '',
    categories: [],
    types: [],
    tag: '',
    sort: 'newest'
  };

  function readUrl() {
    var params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch (err) {
      return;
    }
    state.query = params.get('q') || '';
    state.tag = params.get('tag') || '';
    state.categories = params.getAll('category').filter(Boolean);
    state.types = params.getAll('type').filter(Boolean);
    var sort = params.get('sort');
    if (sort === 'company' || sort === 'title' || sort === 'newest') state.sort = sort;
  }

  function writeUrl() {
    if (!window.history || !window.history.replaceState) return;
    var params = new URLSearchParams();
    var q = state.query.trim();
    if (q) params.set('q', q);
    state.categories.forEach(function (c) { params.append('category', c); });
    state.types.forEach(function (t) { params.append('type', t); });
    if (state.tag) params.set('tag', state.tag);
    if (state.sort !== 'newest') params.set('sort', state.sort);
    var qs = params.toString();
    var next = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
    try {
      window.history.replaceState(null, '', next);
    } catch (err) {
      /* file:// in some browsers can reject replaceState; filtering still works. */
    }
  }

  function make(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function jobHref(job) {
    return prefix + 'jobs/' + encodeURIComponent(job.slug) + '.html';
  }

  function tagHref(tag) {
    return prefix + 'index.html?tag=' + encodeURIComponent(tag);
  }

  function sameTag(a, b) {
    return String(a || '').toLowerCase() === String(b || '').toLowerCase();
  }

  function createJobCard(job) {
    var classes = 'job-card';
    if (job.is_sample) classes += ' job-card--sample';
    if (job.is_featured) classes += ' job-card--featured';
    var article = make('article', classes);
    article.setAttribute('data-job-id', job.id || job.slug);

    var top = make('div', 'job-card-top');
    var badges = make('div', 'job-card-badges');

    var catBadge = make('span', 'badge badge-category');
    var dot = make('span', 'cat-dot cat-dot--' + job.category);
    dot.setAttribute('aria-hidden', 'true');
    catBadge.appendChild(dot);
    catBadge.appendChild(document.createTextNode(job.category_short || job.category_name || 'Role'));
    badges.appendChild(catBadge);

    if (job.is_featured) {
      badges.appendChild(make('span', 'badge badge-featured', '★ Featured'));
    } else if (job.is_sample) {
      badges.appendChild(make('span', 'badge badge-sample', 'SAMPLE / DEMO'));
    } else if (job.badge === 'CACHED') {
      badges.appendChild(make('span', 'badge badge-cached', 'CACHED FEED'));
    } else {
      var live = make('span', 'badge badge-live');
      var liveDot = make('span', 'live-dot');
      liveDot.setAttribute('aria-hidden', 'true');
      live.appendChild(liveDot);
      live.appendChild(document.createTextNode('LIVE FEED'));
      badges.appendChild(live);
    }
    if (job.is_new) badges.appendChild(make('span', 'badge badge-new', 'New'));
    top.appendChild(badges);

    var posted = make('time', 'job-posted', job.date_label || 'Date not listed');
    if (job.published_at) posted.setAttribute('datetime', job.published_at);
    top.appendChild(posted);
    article.appendChild(top);

    var title = make('h3', 'job-title');
    var titleLink = make('a', '', job.title);
    titleLink.setAttribute('href', jobHref(job));
    title.appendChild(titleLink);
    article.appendChild(title);

    article.appendChild(make('p', 'job-company', job.company));

    var meta = make('div', 'job-meta');
    meta.appendChild(make('span', 'meta-item', job.location || 'Remote'));
    if (job.work_type && job.work_type !== 'Not specified') {
      meta.appendChild(make('span', 'meta-item', job.work_type));
    }
    if (job.salary) {
      meta.appendChild(make('span', 'meta-item meta-salary', job.salary));
    }
    article.appendChild(meta);

    var tags = make('div', 'tag-list');
    var maxTags = 4;
    (job.tags || []).slice(0, maxTags).forEach(function (tag) {
      var chip = make('a', 'tag-chip' + (state.tag && sameTag(state.tag, tag) ? ' is-active' : ''), tag);
      chip.setAttribute('href', tagHref(tag));
      chip.setAttribute('data-tag', tag);
      tags.appendChild(chip);
    });
    if ((job.tags || []).length > maxTags) {
      tags.appendChild(make('span', 'tag-more', '+' + ((job.tags || []).length - maxTags)));
    }
    article.appendChild(tags);

    var footer = make('div', 'job-card-footer');
    var sourceLabel = job.source_label || 'Sample data';
    if (job.is_featured) {
      footer.appendChild(make('span', 'source-link source-link--featured', '★ Featured listing'));
    } else if (!job.is_sample && job.source_url) {
      var source = make('a', 'source-link', 'via ' + sourceLabel);
      source.setAttribute('href', job.source_url);
      source.setAttribute('target', '_blank');
      source.setAttribute('rel', 'noopener');
      footer.appendChild(source);
    } else {
      footer.appendChild(make('span', 'source-link source-link--plain', 'via ' + sourceLabel));
    }
    var view = make('a', 'job-link', 'View role →');
    view.setAttribute('href', jobHref(job));
    footer.appendChild(view);
    article.appendChild(footer);

    return article;
  }

  function haystack(job) {
    return [
      job.title,
      job.company,
      job.category_name,
      job.category_short,
      job.location,
      job.work_type,
      job.salary,
      (job.tags || []).join(' '),
      job.source_label
    ].join(' ').toLowerCase();
  }

  function filteredJobs() {
    var terms = state.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var list = JOBS.filter(function (job) {
      if (terms.length) {
        var hay = haystack(job);
        for (var i = 0; i < terms.length; i++) {
          if (hay.indexOf(terms[i]) === -1) return false;
        }
      }
      if (state.categories.length && state.categories.indexOf(job.category) === -1) return false;
      if (state.types.length && state.types.indexOf(job.work_type) === -1) return false;
      if (state.tag) {
        var found = (job.tags || []).some(function (t) { return sameTag(t, state.tag); });
        if (!found) return false;
      }
      return true;
    });

    return list.sort(function (a, b) {
      // Paid featured placements stay pinned regardless of sort order.
      if (!!a.is_featured !== !!b.is_featured) return a.is_featured ? -1 : 1;
      if (state.sort === 'company') {
        var byCompany = String(a.company || '').localeCompare(String(b.company || ''), undefined, { sensitivity: 'base' });
        if (byCompany !== 0) return byCompany;
        return String(a.title || '').localeCompare(String(b.title || ''), undefined, { sensitivity: 'base' });
      }
      if (state.sort === 'title') {
        return String(a.title || '').localeCompare(String(b.title || ''), undefined, { sensitivity: 'base' });
      }
      var ad = a.published_at || '';
      var bd = b.published_at || '';
      if (ad && bd && ad !== bd) return ad < bd ? 1 : -1;
      if (ad && !bd) return -1;
      if (!ad && bd) return 1;
      return String(a.title || '').localeCompare(String(b.title || ''), undefined, { sensitivity: 'base' });
    });
  }

  function syncControls() {
    if (searchInput) searchInput.value = state.query;
    if (searchClear) searchClear.hidden = !state.query;
    categoryBoxes.forEach(function (box) {
      box.checked = state.categories.indexOf(box.value) !== -1;
    });
    typeBoxes.forEach(function (box) {
      box.checked = state.types.indexOf(box.value) !== -1;
    });
    if (sortSelect) sortSelect.value = state.sort;
  }

  function render() {
    var list = filteredJobs();
    var total = JOBS.length;

    grid.innerHTML = '';
    var fragment = document.createDocumentFragment();
    list.forEach(function (job, index) {
      if (promoMarkup && index === 2) {
        fragment.appendChild(promoMarkup.cloneNode(true));
      }
      fragment.appendChild(createJobCard(job));
    });
    if (promoMarkup && list.length > 0 && list.length < 3) {
      fragment.appendChild(promoMarkup.cloneNode(true));
    }
    grid.appendChild(fragment);

    grid.hidden = list.length === 0;
    if (emptyState) emptyState.hidden = list.length !== 0;

    if (resultsCount) {
      if (list.length === total) {
        resultsCount.textContent = 'Showing ' + total + ' role' + (total === 1 ? '' : 's');
      } else {
        resultsCount.textContent = 'Showing ' + list.length + ' of ' + total + ' role' + (total === 1 ? '' : 's');
      }
    }

    if (activeBar && activeTagLabel) {
      activeBar.hidden = !state.tag;
      activeTagLabel.textContent = state.tag ? 'Tag: ' + state.tag : '';
    }
    if (searchClear) searchClear.hidden = !state.query;

    grid.querySelectorAll('[data-tag]').forEach(function (chip) {
      var active = state.tag && sameTag(state.tag, chip.getAttribute('data-tag'));
      chip.classList.toggle('is-active', !!active);
    });
  }

  function apply() {
    render();
    writeUrl();
  }

  var searchTimer = null;
  function scheduleSearchApply() {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(apply, 65);
  }

  if (searchInput) {
    searchInput.addEventListener('input', function () {
      state.query = searchInput.value || '';
      if (searchClear) searchClear.hidden = !state.query;
      scheduleSearchApply();
    });
    searchInput.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        state.query = '';
        searchInput.value = '';
        apply();
      }
    });
  }

  if (searchClear) {
    searchClear.addEventListener('click', function () {
      state.query = '';
      if (searchInput) {
        searchInput.value = '';
        searchInput.focus();
      }
      apply();
    });
  }

  categoryBoxes.forEach(function (box) {
    box.addEventListener('change', function () {
      state.categories = categoryBoxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
      apply();
    });
  });

  typeBoxes.forEach(function (box) {
    box.addEventListener('change', function () {
      state.types = typeBoxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
      apply();
    });
  });

  if (sortSelect) {
    sortSelect.addEventListener('change', function () {
      state.sort = sortSelect.value;
      apply();
    });
  }

  function clearAll() {
    state.query = '';
    state.categories = [];
    state.types = [];
    state.tag = '';
    state.sort = 'newest';
    syncControls();
    apply();
  }

  if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', clearAll);
  if (emptyClearBtn) emptyClearBtn.addEventListener('click', clearAll);
  if (clearTagBtn) {
    clearTagBtn.addEventListener('click', function () {
      state.tag = '';
      apply();
    });
  }

  // Tag chips inside the directory become instant in-page filters.
  grid.addEventListener('click', function (event) {
    var chip = event.target.closest('[data-tag]');
    if (!chip || !grid.contains(chip)) return;
    event.preventDefault();
    state.tag = chip.getAttribute('data-tag') || '';
    apply();
    if (activeBar && !activeBar.hidden) {
      activeBar.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });

  // Popular search chips in the hero.
  document.querySelectorAll('[data-quick-search]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.query = btn.getAttribute('data-quick-search') || '';
      syncControls();
      apply();
      var jobsSection = document.getElementById('jobs');
      if (jobsSection && typeof jobsSection.scrollIntoView === 'function') {
        jobsSection.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    });
  });

  // Drop any URL params that don't map to current jobs.
  readUrl();
  var validCategories = categoryBoxes.map(function (b) { return b.value; });
  if (validCategories.length) {
    state.categories = state.categories.filter(function (c) { return validCategories.indexOf(c) !== -1; });
  }
  var validTypes = typeBoxes.map(function (b) { return b.value; });
  if (validTypes.length) {
    state.types = state.types.filter(function (t) { return validTypes.indexOf(t) !== -1; });
  }
  syncControls();
  render();
})();
