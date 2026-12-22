import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

/** Whether a downloaded deck is the one the catalogue means. GitHub can go on serving the last one for a few minutes. */
export async function isVersion(text: string, version?: string): Promise<boolean> {
  if (!version) return true;
  return (await digestStringAsync(CryptoDigestAlgorithm.SHA256, text)).startsWith(version);
}
