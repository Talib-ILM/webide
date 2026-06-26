import { CONFIG } from './config';
import { getFileLang } from './types';

let monacoPromise: Promise<void> | null = null;
let editorInstance: any = null;
let currentModel: any = null;
let onChangeCallback: (() => void) | null = null;
let contentListener: any = null;

export function loadMonaco(): Promise<void> {
  if (monacoPromise) return monacoPromise;

  monacoPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${CONFIG.monacoCDN}/loader.js`;
    script.onload = () => {
      const req = (window as any).require;
      if (!req) {
        reject(new Error('Monaco require not available'));
        return;
      }
      req.config({ paths: { vs: CONFIG.monacoCDN } });
      req(['vs/editor/editor.main'], () => {
        defineWebIDETheme();
        resolve();
      }, (err: any) => reject(err));
    };
    script.onerror = () => reject(new Error('Failed to load Monaco loader'));
    document.head.appendChild(script);
  });

  return monacoPromise;
}

function defineWebIDETheme(): void {
  window.monaco.editor.defineTheme('webide-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6A9955', fontStyle: 'italic' },
      { token: 'keyword', foreground: '569CD6' },
      { token: 'string', foreground: 'CE9178' },
      { token: 'number', foreground: 'B5CEA8' },
      { token: 'type', foreground: '4EC9B0' },
      { token: 'function', foreground: 'DCDCAA' },
      { token: 'variable', foreground: '9CDCFE' },
      { token: 'constant', foreground: '4FC1FF' },
    ],
    colors: {
      'editor.background': '#1e1e1e',
      'editor.foreground': '#d4d4d4',
      'editor.lineHighlightBackground': '#2a2d2e',
      'editor.selectionBackground': '#264f78',
      'editor.inactiveSelectionBackground': '#3a3d41',
      'editorCursor.foreground': '#aeafad',
      'editorLineNumber.foreground': '#858585',
      'editorLineNumber.activeForeground': '#c6c6c6',
    },
  });
}

export async function createEditor(container: HTMLElement): Promise<void> {
  await loadMonaco();

  editorInstance = window.monaco.editor.create(container, {
    value: '',
    language: 'plaintext',
    theme: 'webide-dark',
    automaticLayout: true,
    fontSize: CONFIG.defaultFontSize,
    minimap: { enabled: true },
    lineNumbers: 'on',
    scrollBeyondLastLine: false,
    wordWrap: 'off',
    tabSize: 2,
    renderWhitespace: 'selection',
    bracketPairColorization: { enabled: true },
    smoothScrolling: true,
    cursorBlinking: 'smooth',
    padding: { top: 8 },
  });
}

export function setEditorContent(content: string, language: string): void {
  if (!editorInstance) return;

  if (contentListener) {
    contentListener.dispose();
    contentListener = null;
  }

  const model = window.monaco.editor.createModel(content, language);
  editorInstance.setModel(model);

  if (currentModel && currentModel !== model) {
    currentModel.dispose();
  }
  currentModel = model;

  contentListener = model.onDidChangeContent(() => {
    onChangeCallback?.();
  });
}

export function getEditorContent(): string {
  return editorInstance?.getValue() ?? '';
}

export function setEditorOnChange(callback: () => void): void {
  onChangeCallback = callback;
}

export function setEditorFontSize(size: number): void {
  editorInstance?.updateOptions({ fontSize: size });
}

export function focusEditor(): void {
  editorInstance?.focus();
}

export function revealLine(line: number): void {
  if (editorInstance) {
    editorInstance.revealLineInCenter(line);
    editorInstance.setPosition({ lineNumber: line, column: 1 });
    editorInstance.focus();
  }
}

export function clearEditor(): void {
  if (contentListener) {
    contentListener.dispose();
    contentListener = null;
  }
  if (currentModel) {
    currentModel.dispose();
    currentModel = null;
  }
  if (editorInstance) {
    editorInstance.setModel(null);
  }
  onChangeCallback = null;
}
