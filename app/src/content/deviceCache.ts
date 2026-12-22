import { Directory, File, Paths } from 'expo-file-system';

const folder = new Directory(Paths.document, 'library');
const fileFor = (path: string) => new File(folder, path.replace(/\//g, '__'));

/** Keeps downloaded library files on the phone so they open without a connection. */
export async function readCached(path: string): Promise<string | null> {
  try {
    const file = fileFor(path);
    return file.exists ? await file.text() : null;
  } catch {
    return null;
  }
}

export function writeCached(path: string, text: string) {
  try {
    if (!folder.exists) folder.create({ intermediates: true });
    const file = fileFor(path);
    if (!file.exists) file.create();
    file.write(text);
  } catch {
    // A full disk only costs us the offline copy.
  }
}
