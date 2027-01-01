import { language, type Language } from './index.ts';

/** The pictures with words painted into them: the reception, the desk, and the two halls with doors. */
export type Sign = 'reception' | 'desk' | 'my-content' | 'private-collection';

const ENGLISH: Record<Sign, number> = {
  reception: require('../../assets/museum/reception.jpg'),
  desk: require('../../assets/museum/desk.jpg'),
  'my-content': require('../../assets/museum/my-content.jpg'),
  'private-collection': require('../../assets/museum/private-collection.jpg'),
};

/** A language is listed here once its signs are painted. Until then its visitors see the English ones. */
const PAINTED: Partial<Record<Language, Record<Sign, number>>> = {
  it: {
    reception: require('../../assets/museum/it/reception.jpg'),
    desk: require('../../assets/museum/it/desk.jpg'),
    'my-content': require('../../assets/museum/it/my-content.jpg'),
    'private-collection': require('../../assets/museum/it/private-collection.jpg'),
  },
  es: {
    reception: require('../../assets/museum/es/reception.jpg'),
    desk: require('../../assets/museum/es/desk.jpg'),
    'my-content': require('../../assets/museum/es/my-content.jpg'),
    'private-collection': require('../../assets/museum/es/private-collection.jpg'),
  },
  fr: {
    reception: require('../../assets/museum/fr/reception.jpg'),
    desk: require('../../assets/museum/fr/desk.jpg'),
    'my-content': require('../../assets/museum/fr/my-content.jpg'),
    'private-collection': require('../../assets/museum/fr/private-collection.jpg'),
  },
  de: {
    reception: require('../../assets/museum/de/reception.jpg'),
    desk: require('../../assets/museum/de/desk.jpg'),
    'my-content': require('../../assets/museum/de/my-content.jpg'),
    'private-collection': require('../../assets/museum/de/private-collection.jpg'),
  },
};

export const sign = (which: Sign): number => PAINTED[language()]?.[which] ?? ENGLISH[which];
