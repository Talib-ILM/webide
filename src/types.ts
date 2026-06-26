export interface FileNode {
  name: string;
  path: string;
  kind: 'file' | 'directory';
  handle: FileSystemFileHandle | FileSystemDirectoryHandle;
  children?: FileNode[];
}

export interface Tab {
  id: string;
  file: FileNode;
  content: string;
  originalContent: string;
  dirty: boolean;
}

export interface SearchResult {
  filePath: string;
  fileName: string;
  line: number;
  column: number;
  content: string;
  matchIndex: number;
}

export interface Settings {
  sidebarWidth: number;
  sidebarVisible: boolean;
  fontSize: number;
}

export interface AppCallbacks {
  onOpenFile: (node: FileNode) => void;
  onRename: (node: FileNode) => void;
  onDelete: (node: FileNode) => void;
  onNewFile: (parent: FileNode) => void;
  onNewFolder: (parent: FileNode) => void;
  onRefresh: () => void;
}

export function getFileIcon(name: string): string {
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  switch (ext) {
    case 'ts': return '\uE628';
    case 'tsx': return '\uE628';
    case 'js': return '\uE60B';
    case 'jsx': return '\uE60B';
    case 'css': return '\uE614';
    case 'html': return '\uE60C';
    case 'json': return '\uE60B';
    case 'md': return '\uE61B';
    case 'svg': return '\uE617';
    case 'png': case 'jpg': case 'jpeg': case 'gif': case 'ico': return '\uE60D';
    default: return '\uE60B';
  }
}

export function getFileLang(name: string): string {
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  switch (ext) {
    case 'ts': case 'tsx': return 'typescript';
    case 'js': case 'jsx': case 'mjs': return 'javascript';
    case 'css': case 'scss': case 'less': return 'css';
    case 'html': case 'htm': return 'html';
    case 'json': return 'json';
    case 'md': return 'markdown';
    case 'xml': return 'xml';
    case 'yaml': case 'yml': return 'yaml';
    case 'py': return 'python';
    case 'rs': return 'rust';
    case 'c': case 'cpp': case 'h': return 'cpp';
    case 'java': return 'java';
    case 'sh': case 'bash': return 'shell';
    case 'sql': return 'sql';
    default: return 'plaintext';
  }
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

const IGNORED_DIRS = new Set(['node_modules', '.git', '.svn', '__pycache__', '.next', '.nuxt', 'dist', 'build', '.cache']);

export function shouldIgnore(name: string): boolean {
  return IGNORED_DIRS.has(name) || name.startsWith('.');
}
