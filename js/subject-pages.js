document.querySelectorAll('.subject-page').forEach((page) => {
    const cards = [...page.querySelectorAll('.activity-grid .activity-card')];
    const visibleCount = page.querySelector('[data-count-visible]');
    const totalCount = page.querySelector('[data-count-total]');
    if (totalCount) totalCount.textContent = String(cards.length);

    const updateCount = () => {
        if (!visibleCount) return;
        visibleCount.textContent = String(cards.filter((card) => card.style.display !== 'none').length);
    };
    const levelButtons = [...page.querySelectorAll('.filter-group .filter-chip[data-filter]:not([data-filter-type])')];
    const subsubjectButtons = [...page.querySelectorAll('.filter-group .filter-chip[data-filter-type="subsubject"]')];
    let selectedLevel = 'all';
    let selectedSubsubject = 'all';
    const applyFilters = () => {
        cards.forEach((card) => {
            const levels = (card.dataset.level || '').split(/\s+/);
            const levelMatches = selectedLevel === 'all' || levels.includes(selectedLevel);
            const subjectMatches = selectedSubsubject === 'all' || card.dataset.subject === selectedSubsubject;
            card.style.display = levelMatches && subjectMatches ? '' : 'none';
        });
        updateCount();
    };
    levelButtons.forEach((button) => {
        button.addEventListener('click', () => {
            selectedLevel = button.dataset.filter;
            applyFilters();
        });
    });
    subsubjectButtons.forEach((button) => {
        button.addEventListener('click', () => {
            selectedSubsubject = button.dataset.filter;
            subsubjectButtons.forEach((candidate) => {
                const isActive = candidate === button;
                candidate.classList.toggle('active', isActive);
                candidate.setAttribute('aria-pressed', String(isActive));
            });
            applyFilters();
        });
    });
    page.querySelectorAll('.filter-group .filter-chip[data-filter]:not([data-filter-type])').forEach((button) => {
        button.addEventListener('click', updateCount);
    });
    updateCount();

    const tabs = [...page.querySelectorAll('.tabs .tab-btn')];
    const linkedTabs = tabs.filter((tab) => tab.hasAttribute('data-tab-link') && tab.id);
    const defaultTab = tabs.find((tab) => tab.classList.contains('active'));
    const tabFromHash = () => linkedTabs.find((tab) => window.location.hash === '#' + tab.id);
    let syncingFromLocation = false;
    tabs.forEach((button) => {
        button.addEventListener('click', () => {
            tabs.forEach((tab) => {
                tab.setAttribute('aria-pressed', tab === button ? 'true' : 'false');
            });
            if (syncingFromLocation || !linkedTabs.length) return;
            const targetHash = linkedTabs.includes(button) ? '#' + button.id : '';
            if (targetHash && window.location.hash !== targetHash) {
                window.history.pushState(null, '', targetHash);
            } else if (!targetHash && tabFromHash()) {
                window.history.pushState(null, '', window.location.pathname + window.location.search);
            }
        });
    });
    if (linkedTabs.length) {
        const syncTab = () => {
            const target = tabFromHash() ||
                (linkedTabs.some((tab) => tab.classList.contains('active')) ? defaultTab : null);
            if (!target || target.classList.contains('active')) return;
            syncingFromLocation = true;
            try {
                target.click(); // Reuse the pre-existing panel and filter interactions.
            } finally {
                syncingFromLocation = false;
            }
        };
        window.addEventListener('hashchange', syncTab);
        syncTab();
    }
});
