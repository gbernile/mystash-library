import { Image, type ImageProps } from 'expo-image';

import { artUrl } from '../content/library';
import type { Book } from '../content/types';
import { roomLook } from '../rooms';

/** A book's painting. Until one is hung, the room's wallpaper stands in. */
export function Artwork({
  book,
  size = 'full',
  fade = 250,
  ...props
}: { book: Book; size?: 'full' | 'small'; fade?: number } & Omit<ImageProps, 'source'>) {
  const { art } = book;
  return (
    <Image
      accessibilityLabel={art ? `${art.title}, ${art.artist}` : book.shortTitle}
      contentFit="cover"
      transition={fade}
      placeholder={art && size === 'full' ? { uri: artUrl(book.id, 'small') } : undefined}
      placeholderContentFit="cover"
      contentPosition={art ? { left: `${art.focus[0]}%`, top: `${art.focus[1]}%` } : 'center'}
      {...props}
      source={art ? { uri: artUrl(book.id, size) } : roomLook(book.category).wallpaper}
    />
  );
}
