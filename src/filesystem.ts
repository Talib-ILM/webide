import { FileNode, shouldIgnore } from './types';

export async function openFolder(): Promise<FileSystemDirectoryHandle | null> {
  if (!('showDirectoryPicker' in window)) {
    return null;
  }
  try {
    const handle = await (window as any).showDirectoryPicker();
    return handle as FileSystemDirectoryHandle;
  } catch (err: any) {
    if (err.name !== 'AbortError' && err.name !== 'SecurityError') {
      console.error('Failed to open folder:', err);
    }
    return null;
  }
}

export async function readDirectory(
  dirHandle: FileSystemDirectoryHandle,
  basePath: string = ''
): Promise<FileNode[]> {
  const entries: FileNode[] = [];
  const seen = new Set<string>();

  for await (const [name, handle] of (dirHandle as any).entries()) {
    if (shouldIgnore(name)) continue;
    if (seen.has(name)) continue;
    seen.add(name);

    const path = basePath ? `${basePath}/${name}` : name;

    if (handle.kind === 'directory') {
      const dirHandle = handle as FileSystemDirectoryHandle;
      const children = await readDirectory(dirHandle, path);
      entries.push({
        name,
        path,
        kind: 'directory',
        handle: dirHandle,
        children,
      });
    } else {
      entries.push({
        name,
        path,
        kind: 'file',
        handle: handle as FileSystemFileHandle,
      });
    }
  }

  entries.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return entries;
}

export async function readFile(fileHandle: FileSystemFileHandle): Promise<string> {
  const file = await fileHandle.getFile();
  return file.text();
}

export async function writeFile(fileHandle: FileSystemFileHandle, content: string): Promise<void> {
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function createFile(
  parentHandle: FileSystemDirectoryHandle,
  name: string
): Promise<FileSystemFileHandle> {
  return parentHandle.getFileHandle(name, { create: true }) as Promise<FileSystemFileHandle>;
}

export async function createDirectory(
  parentHandle: FileSystemDirectoryHandle,
  name: string
): Promise<FileSystemDirectoryHandle> {
  return parentHandle.getDirectoryHandle(name, { create: true }) as Promise<FileSystemDirectoryHandle>;
}

export async function removeEntry(
  parentHandle: FileSystemDirectoryHandle,
  name: string
): Promise<void> {
  await parentHandle.removeEntry(name, { recursive: true });
}

export async function renameEntry(
  parentHandle: FileSystemDirectoryHandle,
  oldName: string,
  newName: string
): Promise<FileSystemFileHandle | FileSystemDirectoryHandle | null> {
  let handle: FileSystemFileHandle | FileSystemDirectoryHandle | null = null;

  try {
    handle = await (parentHandle as any).getFileHandle(oldName);
  } catch {
    try {
      handle = await (parentHandle as any).getDirectoryHandle(oldName);
    } catch {
      return null;
    }
  }

  if (!handle) return null;

  try {
    await (handle as any).move(newName);
    return handle;
  } catch {
    try {
      const content = handle.kind === 'file'
        ? await readFile(handle as FileSystemFileHandle)
        : '';

      await parentHandle.removeEntry(oldName, { recursive: true });

      if (handle.kind === 'file') {
        const newHandle = await createFile(parentHandle, newName);
        await writeFile(newHandle, content);
        return newHandle;
      }
      return null;
    } catch (err) {
      console.error('Rename failed:', err);
      return null;
    }
  }
}

export function supportsFileSystemAccess(): boolean {
  return 'showDirectoryPicker' in window;
}
