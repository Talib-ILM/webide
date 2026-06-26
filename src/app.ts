import { FileNode, Tab, generateId, getFileLang } from './types';
import { CONFIG } from './config';
import { openFolder, readDirectory, readFile, writeFile, createFile, createDirectory, removeEntry, renameEntry, supportsFileSystemAccess } from './filesystem';
import { createEditor, setEditorContent, getEditorContent, setEditorOnChange, clearEditor, focusEditor, revealLine, setEditorFontSize } from './editor';
import { init as initTabs, addTab, removeTab, setActiveTab, getActiveTab, markDirty, updateTabContent, closeAllTabs } from './tabs';
import { init as initFileTree, setNodes, setSelectedPath, expandToPath } from './filetree';
import { init as initSearch, setSearchNodes } from './search';
import { loadSettings, saveSettings } from './settings';
import { Settings } from './types';

let rootHandle: FileSystemDirectoryHandle | null = null;
let rootNode: FileNode | null = null;
let settings: Settings;

const openFolderBtn = document.getElementById('open-folder-btn')!;
const welcomeOpenBtn = document.getElementById('welcome-open-btn')!;
const editorContainer = document.getElementById('editor-container')!;

export async function init(): Promise<void> {
  if (!supportsFileSystemAccess()) {
    showUnsupportedBrowser();
    return;
  }

  settings = loadSettings();

  if (settings.sidebarWidth >= CONFIG.minSidebarWidth) {
    document.getElementById('sidebar')!.style.width = `${settings.sidebarWidth}px`;
  }

  initTabs({
    onTabSelect: (tab) => handleTabSelect(tab),
    onTabClose: (tab) => handleTabClose(tab),
    onTabDirtyChange: () => {},
  });

  initFileTree({
    onOpenFile: (node) => openFile(node),
    onRename: (node) => promptRename(node),
    onDelete: (node) => promptDelete(node),
    onNewFile: (parent) => promptNewFile(parent),
    onNewFolder: (parent) => promptNewFolder(parent),
    onRefresh: () => refreshTree(),
  });

  initSearch((filePath, line) => {
    navigateToFile(filePath, line);
  });

  setupKeyboardShortcuts();
  setupResizeHandle();
  setupOpenFolderButtons();
  setupWelcomeButton();

  updateStatusBar();
}

function setupOpenFolderButtons(): void {
  openFolderBtn.addEventListener('click', handleOpenFolder);
  welcomeOpenBtn.addEventListener('click', handleOpenFolder);
}

function setupWelcomeButton(): void {
  const welcomeBtn = document.getElementById('welcome-open-btn')!;
  welcomeBtn.addEventListener('click', handleOpenFolder);
}

function setupKeyboardShortcuts(): void {
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'o') {
      e.preventDefault();
      handleOpenFolder();
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      saveCurrentFile();
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'w') {
      e.preventDefault();
      const activeTab = getActiveTab();
      if (activeTab) handleTabClose(activeTab);
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'Tab') {
      e.preventDefault();
      cycleTab(e.shiftKey ? -1 : 1);
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
      e.preventDefault();
      quickOpen();
    }

    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'F') {
      e.preventDefault();
      toggleSearch();
    }
  });
}

function setupResizeHandle(): void {
  const handle = document.getElementById('resize-handle')!;
  const sidebar = document.getElementById('sidebar')!;
  let isDragging = false;

  handle.addEventListener('mousedown', (e) => {
    isDragging = true;
    handle.classList.add('active');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const width = Math.max(CONFIG.minSidebarWidth, Math.min(CONFIG.maxSidebarWidth, e.clientX));
    sidebar.style.width = `${width}px`;
    settings.sidebarWidth = width;
  });

  document.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      handle.classList.remove('active');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      saveSettings(settings);
    }
  });
}

async function handleOpenFolder(): Promise<void> {
  const handle = await openFolder();
  if (!handle) return;

  rootHandle = handle;

  try {
    await verifyPermission(handle, true);
  } catch {
    showToast('Permission denied');
    return;
  }

  await loadFolder(handle);
}

async function verifyPermission(handle: FileSystemDirectoryHandle, withWrite: boolean): Promise<boolean> {
  const opts: any = { mode: withWrite ? 'readwrite' : 'read' };
  if ((await handle.queryPermission(opts)) === 'granted') return true;
  if ((await handle.requestPermission(opts)) === 'granted') return true;
  return false;
}

async function loadFolder(handle: FileSystemDirectoryHandle): Promise<void> {
  showToast('Loading folder...');
  clearEditor();
  closeAllTabs();

  const node: FileNode = {
    name: handle.name,
    path: '',
    kind: 'directory',
    handle,
    children: await readDirectory(handle),
  };
  rootNode = node;

  const children = node.children || [];
  setNodes(children);
  setSearchNodes(children);

  document.getElementById('welcome-screen')!.classList.add('hidden');

  updateStatusBar(`${handle.name} — ${countFiles(children)} files`);
  showToast(`Opened ${handle.name}`);
}

function countFiles(nodes: FileNode[]): number {
  let count = 0;
  for (const node of nodes) {
    if (node.kind === 'file') count++;
    if (node.children) count += countFiles(node.children);
  }
  return count;
}

async function openFile(node: FileNode): Promise<void> {
  if (node.kind !== 'file') return;

  const tab: Tab = {
    id: generateId(),
    file: node,
    content: '',
    originalContent: '',
    dirty: false,
  };

  try {
    const content = await readFile(node.handle as FileSystemFileHandle);
    tab.content = content;
    tab.originalContent = content;
  } catch (err) {
    showToast(`Failed to read ${node.name}`);
    return;
  }

  addTab(tab);

  const lang = getFileLang(node.name);
  setEditorContent(tab.content, lang);
  setEditorOnChange(() => {
    const active = getActiveTab();
    if (active && !active.dirty) {
      markDirty(active.id, true);
    }
  });

  updateStatusBar(node.path);
}

function handleTabSelect(tab: Tab): void {
  document.getElementById('welcome-screen')!.classList.add('hidden');

  const lang = getFileLang(tab.file.name);
  setEditorContent(tab.content, lang);
  setEditorOnChange(() => {
    if (!tab.dirty) {
      markDirty(tab.id, true);
    }
  });
  setSelectedPath(tab.file.path);
  expandToPath(tab.file.path);
  updateStatusBar(tab.file.path);
}

function handleTabClose(tab: Tab): void {
  removeTab(tab.id);
  const active = getActiveTab();
  if (active) {
    handleTabSelect(active);
  } else {
    clearEditor();
    document.getElementById('welcome-screen')!.classList.remove('hidden');
    updateStatusBar();
  }
}

async function saveCurrentFile(): Promise<void> {
  const tab = getActiveTab();
  if (!tab) return;

  const content = getEditorContent();
  if (content === tab.originalContent) {
    tab.dirty = false;
    markDirty(tab.id, false);
    showToast('No changes to save');
    return;
  }

  try {
    await writeFile(tab.file.handle as FileSystemFileHandle, content);
    tab.content = content;
    tab.originalContent = content;
    tab.dirty = false;
    updateTabContent(tab.id, content);
    showToast('Saved');
  } catch (err) {
    showToast('Failed to save file');
  }
}

function promptRename(node: FileNode): void {
  const newName = prompt('Rename:', node.name);
  if (!newName || newName === node.name) return;

  const parentPath = node.path.includes('/')
    ? node.path.substring(0, node.path.lastIndexOf('/'))
    : '';
  const parent = findParentByPath(rootNode?.children || [], parentPath);

  if (!parent || !parentHandle(parent)) return;

  renameEntry(parentHandle(parent), node.name, newName).then(() => {
    if (rootHandle) loadFolder(rootHandle);
  });
}

function parentHandle(node: FileNode): FileSystemDirectoryHandle | null {
  if (node.handle.kind === 'directory') return node.handle as FileSystemDirectoryHandle;
  return null;
}

function promptDelete(node: FileNode): void {
  if (!confirm(`Delete "${node.name}"?`)) return;

  const parentPath = node.path.includes('/')
    ? node.path.substring(0, node.path.lastIndexOf('/'))
    : '';
  const parent = findParentByPath(rootNode?.children || [], parentPath);

  if (!parent || !parentHandle(parent)) return;

  removeEntry(parentHandle(parent), node.name).then(() => {
    if (rootHandle) loadFolder(rootHandle);
  });
}

function promptNewFile(parent: FileNode): void {
  const name = prompt('File name:');
  if (!name) return;

  const handle = parentHandle(parent);
  if (!handle) return;

  createFile(handle, name).then(async (fileHandle) => {
    await writeFile(fileHandle, '');
    if (rootHandle) loadFolder(rootHandle);
    const newParent = findParentByPath(rootNode?.children || [], parent.path === '' ? name : `${parent.path}/${name}`);
    if (newParent) openFile(newParent);
  });
}

function promptNewFolder(parent: FileNode): void {
  const name = prompt('Folder name:');
  if (!name) return;

  const handle = parentHandle(parent);
  if (!handle) return;

  createDirectory(handle, name).then(() => {
    if (rootHandle) loadFolder(rootHandle);
  });
}

function findParentByPath(nodes: FileNode[], path: string): FileNode | null {
  if (!path) return rootNode;
  for (const node of nodes) {
    if (node.path === path && node.kind === 'directory') return node;
    if (node.children) {
      const found = findParentByPath(node.children, path);
      if (found) return found;
    }
  }
  return null;
}

function cycleTab(direction: number): void {
  const tabs = document.querySelectorAll('#tabs-bar .tab');
  if (tabs.length === 0) return;

  const active = document.querySelector('#tabs-bar .tab.active');
  let idx = 0;
  if (active) {
    idx = Array.from(tabs).indexOf(active) + direction;
    if (idx < 0) idx = tabs.length - 1;
    if (idx >= tabs.length) idx = 0;
  }
  const target = tabs[idx] as HTMLElement;
  if (target.dataset.tabId) setActiveTab(target.dataset.tabId);
}

function quickOpen(): void {
  const name = prompt('Open file:');
  if (!name || !rootNode?.children) return;
  const matches = findFilesByName(rootNode.children, name);
  if (matches.length === 1) {
    openFile(matches[0]);
  } else if (matches.length > 1) {
    const list = matches.map((f, i) => `${i + 1}. ${f.path}`).join('\n');
    const choice = prompt(`Multiple matches:\n${list}\n\nEnter number:`);
    if (choice) {
      const idx = parseInt(choice, 10) - 1;
      if (idx >= 0 && idx < matches.length) openFile(matches[idx]);
    }
  }
}

function findFilesByName(nodes: FileNode[], query: string): FileNode[] {
  const results: FileNode[] = [];
  const lower = query.toLowerCase();
  for (const node of nodes) {
    if (node.kind === 'file' && node.name.toLowerCase().includes(lower)) {
      results.push(node);
    }
    if (node.children) results.push(...findFilesByName(node.children, query));
  }
  return results;
}

function toggleSearch(): void {
  const panel = document.getElementById('search-panel')!;
  panel.classList.toggle('hidden');
  if (!panel.classList.contains('hidden')) {
    (document.getElementById('search-input') as HTMLInputElement)?.focus();
  }
}

function navigateToFile(filePath: string, line: number): void {
  if (!rootNode?.children) return;
  const node = findNodeByPathInTree(rootNode.children, filePath);
  if (node) {
    openFile(node).then(() => {
      setTimeout(() => revealLine(line), 200);
    });
  }
}

function findNodeByPathInTree(nodes: FileNode[], path: string): FileNode | null {
  for (const node of nodes) {
    if (node.path === path && node.kind === 'file') return node;
    if (node.children) {
      const found = findNodeByPathInTree(node.children, path);
      if (found) return found;
    }
  }
  return null;
}

function refreshTree(): void {
  if (rootHandle) loadFolder(rootHandle);
}

function updateStatusBar(left?: string): void {
  const leftEl = document.getElementById('status-left')!;
  const rightEl = document.getElementById('status-right')!;
  leftEl.textContent = left || '';
  rightEl.textContent = 'WebIDE';
}

function showToast(message: string): void {
  const toast = document.getElementById('toast')!;
  toast.textContent = message;
  toast.classList.remove('hidden');

  clearTimeout((toast as any)._timeout);
  (toast as any)._timeout = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2000);
}

function showUnsupportedBrowser(): void {
  document.body.innerHTML = `
    <div class="unsupported-browser">
      <div>
        <h2>Browser Not Supported</h2>
        <p>WebIDE requires the File System Access API, which is only available in</p>
        <p><strong>Google Chrome</strong>, <strong>Microsoft Edge</strong>, or <strong>Brave</strong>.</p>
        <p style="margin-top: 20px; color: var(--text-muted); font-size: 12px;">
          Please open this page in a supported browser.
        </p>
      </div>
    </div>
  `;
}
