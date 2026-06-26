import { Tab } from './types';

let tabs: Tab[] = [];
let activeTabId: string | null = null;
let callbacks: {
  onTabSelect: (tab: Tab) => void;
  onTabClose: (tab: Tab) => void;
  onTabDirtyChange: (tab: Tab) => void;
} | null = null;

const container = document.getElementById('tabs-bar')!;

export function init(cbs: typeof callbacks): void {
  callbacks = cbs;
}

export function addTab(tab: Tab): void {
  const existing = tabs.find(t => t.file.path === tab.file.path);
  if (existing) {
    setActiveTab(existing.id);
    return;
  }
  tabs.push(tab);
  if (!activeTabId) {
    activeTabId = tab.id;
  }
  render();
  setActiveTab(tab.id);
}

export function removeTab(tabId: string): void {
  const idx = tabs.findIndex(t => t.id === tabId);
  if (idx === -1) return;
  tabs.splice(idx, 1);

  if (activeTabId === tabId) {
    if (tabs.length > 0) {
      const newIdx = Math.min(idx, tabs.length - 1);
      setActiveTab(tabs[newIdx].id);
    } else {
      activeTabId = null;
      render();
      return;
    }
  }
  render();
}

export function setActiveTab(tabId: string): void {
  const tab = tabs.find(t => t.id === tabId);
  if (!tab) return;
  activeTabId = tabId;
  render();
  callbacks?.onTabSelect(tab);
}

export function getActiveTab(): Tab | undefined {
  return tabs.find(t => t.id === activeTabId);
}

export function markDirty(tabId: string, dirty: boolean): void {
  const tab = tabs.find(t => t.id === tabId);
  if (!tab) return;
  tab.dirty = dirty;
  render();
}

export function updateTabContent(tabId: string, content: string): void {
  const tab = tabs.find(t => t.id === tabId);
  if (!tab) return;
  tab.originalContent = content;
  tab.dirty = false;
  render();
}

export function closeAllTabs(): void {
  tabs = [];
  activeTabId = null;
  render();
}

function render(): void {
  container.innerHTML = '';
  for (const tab of tabs) {
    const el = document.createElement('div');
    el.className = `tab${tab.id === activeTabId ? ' active' : ''}`;
    el.dataset.tabId = tab.id;

    const nameEl = document.createElement('span');
    nameEl.className = 'tab-name';
    nameEl.textContent = tab.file.name;
    el.appendChild(nameEl);

    if (tab.dirty) {
      const dirtyEl = document.createElement('span');
      dirtyEl.className = 'tab-dirty';
      el.appendChild(dirtyEl);
    }

    const closeEl = document.createElement('span');
    closeEl.className = 'tab-close';
    closeEl.textContent = '\u00D7';
    closeEl.addEventListener('click', (e) => {
      e.stopPropagation();
      handleClose(tab);
    });
    el.appendChild(closeEl);

    el.addEventListener('click', () => setActiveTab(tab.id));
    el.addEventListener('mousedown', (e) => {
      if (e.button === 1) {
        e.preventDefault();
        handleClose(tab);
      }
    });

    container.appendChild(el);
  }

  if (tabs.length > 0) {
    const activeEl = container.querySelector('.tab.active');
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }
}

function handleClose(tab: Tab): void {
  callbacks?.onTabClose(tab);
}

export function getTabs(): Tab[] {
  return tabs;
}
