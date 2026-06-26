import { FileNode, AppCallbacks } from './types';

const container = document.getElementById('file-tree')!;
const contextMenu = document.getElementById('context-menu')!;

let nodes: FileNode[] = [];
let expandedDirs = new Set<string>();
let selectedPath: string | null = null;
let callbacks: AppCallbacks | null = null;

export function init(cbs: AppCallbacks): void {
  callbacks = cbs;

  document.addEventListener('click', () => {
    contextMenu.classList.add('hidden');
  });

  document.getElementById('new-file-btn')!.addEventListener('click', () => {
    const parent = getRootDir();
    if (parent) callbacks?.onNewFile(parent);
  });

  document.getElementById('new-folder-btn')!.addEventListener('click', () => {
    const parent = getRootDir();
    if (parent) callbacks?.onNewFolder(parent);
  });

  contextMenu.querySelectorAll('.context-menu-item').forEach((item) => {
    item.addEventListener('click', (e) => {
      const action = (item as HTMLElement).dataset.action;
      const path = contextMenu.dataset.path;
      if (!path) return;
      const node = findNodeByPath(nodes, path);
      if (!node) return;

      contextMenu.classList.add('hidden');

      if (action === 'rename') callbacks?.onRename(node);
      if (action === 'delete') callbacks?.onDelete(node);
    });
  });
}

function getRootDir(): FileNode | null {
  if (nodes.length === 1 && nodes[0].kind === 'directory') return nodes[0];
  return null;
}

export function setNodes(fileNodes: FileNode[]): void {
  nodes = fileNodes;
  render();
}

export function setSelectedPath(path: string | null): void {
  selectedPath = path;
  render();
}

function render(): void {
  container.innerHTML = '';

  for (const node of nodes) {
    renderNode(node, container, 0);
  }

  if (nodes.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'padding: 12px; color: var(--text-muted); font-size: 12px; text-align: center;';
    empty.textContent = 'No files found';
    container.appendChild(empty);
  }
}

function renderNode(node: FileNode, parent: HTMLElement, depth: number): void {
  if (node.kind === 'directory') {
    const isExpanded = expandedDirs.has(node.path);

    const item = document.createElement('div');
    item.className = `tree-item${node.path === selectedPath ? ' selected' : ''}`;
    item.style.setProperty('--depth', String(depth));
    item.dataset.path = node.path;

    const toggle = document.createElement('span');
    toggle.className = `tree-toggle${isExpanded ? ' expanded' : ''}`;
    toggle.textContent = '\u25B6';
    item.appendChild(toggle);

    const icon = document.createElement('span');
    icon.className = 'tree-item-icon folder';
    icon.textContent = isExpanded ? '\uD83D\uDCC2' : '\uD83D\uDCC1';
    item.appendChild(icon);

    const name = document.createElement('span');
    name.className = 'tree-item-name';
    name.textContent = node.name;
    item.appendChild(name);

    item.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isExpanded) {
        expandedDirs.delete(node.path);
      } else {
        expandedDirs.add(node.path);
      }
      render();
    });

    item.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showContextMenu(e.clientX, e.clientY, node.path);
    });

    parent.appendChild(item);

    if (isExpanded && node.children) {
      for (const child of node.children) {
        renderNode(child, parent, depth + 1);
      }
    }
  } else {
    const item = document.createElement('div');
    item.className = `tree-item${node.path === selectedPath ? ' selected' : ''}`;
    item.style.setProperty('--depth', String(depth));
    item.dataset.path = node.path;

    const toggle = document.createElement('span');
    toggle.className = 'tree-toggle';
    toggle.style.visibility = 'hidden';
    toggle.textContent = '\u25B6';
    item.appendChild(toggle);

    const icon = document.createElement('span');
    icon.className = 'tree-item-icon file';
    icon.textContent = '\uD83D\uDCC4';
    item.appendChild(icon);

    const name = document.createElement('span');
    name.className = 'tree-item-name';
    name.textContent = node.name;
    item.appendChild(name);

    item.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedPath = node.path;
      render();
      callbacks?.onOpenFile(node);
    });

    item.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showContextMenu(e.clientX, e.clientY, node.path);
    });

    parent.appendChild(item);
  }
}

function showContextMenu(x: number, y: number, path: string): void {
  contextMenu.style.left = `${x}px`;
  contextMenu.style.top = `${y}px`;
  contextMenu.dataset.path = path;
  contextMenu.classList.remove('hidden');
}

function findNodeByPath(nodes: FileNode[], path: string): FileNode | null {
  for (const node of nodes) {
    if (node.path === path) return node;
    if (node.children) {
      const found = findNodeByPath(node.children, path);
      if (found) return found;
    }
  }
  return null;
}

export function refreshTree(): void {
  render();
}

export function expandToPath(path: string): void {
  const parts = path.split('/');
  let current = '';
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    expandedDirs.add(current);
  }
  render();
}
