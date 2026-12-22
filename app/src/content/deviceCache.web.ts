/** On the web the browser's own cache already does this job. */
export async function readCached(_path: string): Promise<string | null> {
  return null;
}

export function writeCached(_path: string, _text: string) {}
