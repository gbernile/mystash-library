import { useLibrary } from '../content/LibraryProvider';
import type { Book, Card } from '../content/types';
import { t } from '../i18n';
import { colors } from '../theme';
import { Small } from './ui';

/** Says why these ideas are in English when the museum isn't. Shows nothing while there are none, and nothing in the English museum. */
export function InEnglish({ book, cards }: { book: Book; cards: Card[] }) {
  const { language } = useLibrary();
  if (language === 'en' || !cards.some((card) => !card.language)) return null;
  return (
    <Small style={{ color: colors.amber }}>
      {book.english ? t('This translation needs a connection. For now the ideas are in English.') : t('This book isn’t translated yet, so its ideas are in English.')}
    </Small>
  );
}
