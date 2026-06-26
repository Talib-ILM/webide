import { FileNode, SearchResult } from './types';
import { readFile } from './filesystem';

let results: SearchResult[] = [];
let nodes: FileNode[] = [];

const searchInput = document.getElementById('search-input') as HTMLInputElement;
const searchResults = document.getElementById('search-results')!;
const searchPanel = document.getElementById('search-panel')!;
const searchCloseBtn = document.getElementById('search-close-btn')!;
const searchBtn = document.getElementById('search-btn')!;

let onNavigate: ((filePath: string, line: number) => void) | null = null;
let debounceTimer: any = null;

export function init(cb: typeof onNavigate): void {
  onNavigate = cb;

  searchBtn.addEventListener('click', togglePanel);
  searchCloseBtn.addEventListener('click', hidePanel);

  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(performSearch, 300);
  });

  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hidePanel();
    if (e.key === 'Enter') performSearch();
  });
}

export function setSearchNodes(fileNodes: FileNode[]): void {
  nodes = fileNodes;
}

function togglePanel(): void {
  if (searchPanel.classList.contains('hidden')) {
    showPanel();
  } else {
    hidePanel();
  }
}

function showPanel(): void {
  searchPanel.classList.remove('hidden');
  searchInput.value = '';
  searchResults.innerHTML = '';
  searchInput.focus();
}

function hidePanel(): void {
  searchPanel.classList.add('hidden');
  searchInput.value = '';
  searchResults.innerHTML = '';
  results = [];
}

async function performSearch(): Promise<void> {
  const query = searchInput.value.trim().toLowerCase();
  if (!query) {
    searchResults.innerHTML = '';
    results = [];
    return;
  }

  searchResults.innerHTML = '<div class="search-result-item" style="color:var(--text-muted)">Searching...</div>';
  results = [];

  const allFiles = collectFiles(nodes);

  for (const file of allFiles) {
    try {
      const content = await readFile(file.handle as FileSystemFileHandle);
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const lower = line.toLowerCase();
        let idx = lower.indexOf(query);
        while (idx !== -1) {
          results.push({
            filePath: file.path,
            fileName: file.name,
            line: i + 1,
            column: idx + 1,
            content: line,
            matchIndex: idx,
          });
          idx = lower.indexOf(query, idx + 1);
        }
      }
    } catch {
      // skip files that can't be read
    }
  }

  renderResults(query);
}

function renderResults(query: string): void {
  searchResults.innerHTML = '';

  if (results.length === 0) {
    searchResults.innerHTML = '<div class="search-result-item" style="color:var(--text-muted)">No results found</div>';
    return;
  }

  const MAX_RESULTS = 200;
  const display = results.slice(0, MAX_RESULTS);

  for (const result of display) {
    const el = document.createElement('div');
    el.className = 'search-result-item';
    el.dataset.path = result.filePath;
    el.dataset.line = String(result.line);

    const fileEl = document.createElement('div');
    fileEl.className = 'search-result-file';
    fileEl.textContent = `${result.filePath}:${result.line}`;
    el.appendChild(fileEl);

    const lineEl = document.createElement('div');
    lineEl.className = 'search-result-line';
    lineEl.innerHTML = highlightMatch(escapeHtml(result.content), result.matchIndex, query.length);
    el.appendChild(lineEl);

    el.addEventListener('click', () => {
      onNavigate?.(result.filePath, result.line);
    });

    searchResults.appendChild(el);
  }

  if (results.length > MAX_RESULTS) {
    const more = document.createElement('div');
    more.className = 'search-result-item';
    more.style.color = 'var(--text-muted)';
    more.textContent = `... and ${results.length - MAX_RESULTS} more results`;
    searchResults.appendChild(more);
  }
}

function collectFiles(nodes: FileNode[]): FileNode[] {
  const files: FileNode[] = [];
  for (const node of nodes) {
    if (node.kind === 'file') {
      files.push(node);
    }
    if (node.children) {
      files.push(...collectFiles(node.children));
    }
  }
  return files;
}

function highlightMatch(text: string, matchIdx: number, matchLen: number): string {
  const before = escapeHtml(text.substring(0, matchIdx));
  const match = escapeHtml(text.substring(matchIdx, matchIdx + matchLen));
  const after = escapeHtml(text.substring(matchIdx + matchLen));
  return `${before}<span class="search-result-match">${match}</span>${after}`;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
