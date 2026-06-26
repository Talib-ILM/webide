interface Window {
  monaco: typeof monaco;
}

declare var monaco: {
  editor: {
    create(domElement: HTMLElement, options: monaco.editor.IStandaloneEditorConstructionOptions): monaco.editor.IStandaloneCodeEditor;
    defineTheme(name: string, themeData: monaco.editor.IStandaloneThemeData): void;
    getModels(): monaco.editor.ITextModel[];
    setTheme(theme: string): void;
  };
  languages: {
    registerCompletionItemProvider(language: string, provider: any): void;
  };
};

declare namespace monaco.editor {
  interface IStandaloneCodeEditor {
    getValue(): string;
    setValue(value: string): void;
    getModel(): ITextModel | null;
    setModel(model: ITextModel | null): void;
    layout(): void;
    focus(): void;
    onDidChangeModelContent(callback: () => void): IDisposable;
    getPosition(): IPosition | null;
    setPosition(position: IPosition): void;
    revealLineInCenter(line: number): void;
    dispose(): void;
    updateOptions(options: Partial<IStandaloneEditorConstructionOptions>): void;
  }

  interface IStandaloneEditorConstructionOptions {
    value?: string;
    language?: string;
    theme?: string;
    automaticLayout?: boolean;
    fontSize?: number;
    minimap?: { enabled: boolean };
    lineNumbers?: string;
    scrollBeyondLastLine?: boolean;
    wordWrap?: string;
    tabSize?: number;
  }

  interface ITextModel {
    getValue(): string;
    setValue(value: string): void;
    getLanguageId(): string;
    dispose(): void;
    onDidChangeContent(callback: () => void): IDisposable;
  }

  interface IPosition {
    lineNumber: number;
    column: number;
  }

  interface IStandaloneThemeData {
    base: string;
    inherit: boolean;
    rules: ITokenRule[];
    colors: Record<string, string>;
  }

  interface ITokenRule {
    token: string;
    foreground?: string;
    fontStyle?: string;
  }

  interface IDisposable {
    dispose(): void;
  }
}
