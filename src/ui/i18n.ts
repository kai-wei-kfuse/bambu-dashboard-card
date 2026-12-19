import packaf from './locales/af.json';
import packar from './locales/ar.json';
import packbg from './locales/bg.json';
import packbn from './locales/bn.json';
import packbs from './locales/bs.json';
import packca from './locales/ca.json';
import packcs from './locales/cs.json';
import packcy from './locales/cy.json';
import packda from './locales/da.json';
import packde from './locales/de.json';
import packel from './locales/el.json';
import packen from './locales/en.json';
import packeo from './locales/eo.json';
import packes from './locales/es.json';
import packet from './locales/et.json';
import packeu from './locales/eu.json';
import packfa from './locales/fa.json';
import packfi from './locales/fi.json';
import packfr from './locales/fr.json';
import packfy from './locales/fy.json';
import packga from './locales/ga.json';
import packgl from './locales/gl.json';
import packhe from './locales/he.json';
import packhi from './locales/hi.json';
import packhr from './locales/hr.json';
import packhu from './locales/hu.json';
import packhy from './locales/hy.json';
import packid from './locales/id.json';
import packis from './locales/is.json';
import packit from './locales/it.json';
import packja from './locales/ja.json';
import packka from './locales/ka.json';
import packko from './locales/ko.json';
import packlb from './locales/lb.json';
import packlt from './locales/lt.json';
import packlv from './locales/lv.json';
import packmk from './locales/mk.json';
import packml from './locales/ml.json';
import packms from './locales/ms.json';
import packnb from './locales/nb.json';
import packnl from './locales/nl.json';
import packpl from './locales/pl.json';
import packpt from './locales/pt.json';
import packro from './locales/ro.json';
import packru from './locales/ru.json';
import packsk from './locales/sk.json';
import packsl from './locales/sl.json';
import packsq from './locales/sq.json';
import packsr from './locales/sr.json';
import packsrLatn from './locales/sr-Latn.json';
import packsv from './locales/sv.json';
import packta from './locales/ta.json';
import packte from './locales/te.json';
import packth from './locales/th.json';
import packtr from './locales/tr.json';
import packuk from './locales/uk.json';
import packur from './locales/ur.json';
import packvi from './locales/vi.json';
import packzh from './locales/zh.json';
import packzhHant from './locales/zh-Hant.json';

export type Message = keyof typeof packen;
export const catalogs = {
  'af': { name: 'Afrikaans', messages: packaf },
  'ar': { name: 'العربية', messages: packar, rtl: true },
  'bg': { name: 'Български', messages: packbg },
  'bn': { name: 'বাংলা', messages: packbn },
  'bs': { name: 'Bosanski', messages: packbs },
  'ca': { name: 'Català', messages: packca },
  'cs': { name: 'Čeština', messages: packcs },
  'cy': { name: 'Cymraeg', messages: packcy },
  'da': { name: 'Dansk', messages: packda },
  'de': { name: 'Deutsch', messages: packde },
  'el': { name: 'Ελληνικά', messages: packel },
  'en': { name: 'English', messages: packen },
  'eo': { name: 'Esperanto', messages: packeo },
  'es': { name: 'Español', messages: packes },
  'et': { name: 'Eesti', messages: packet },
  'eu': { name: 'Euskara', messages: packeu },
  'fa': { name: 'فارسی', messages: packfa, rtl: true },
  'fi': { name: 'Suomi', messages: packfi },
  'fr': { name: 'Français', messages: packfr },
  'fy': { name: 'Frysk', messages: packfy },
  'ga': { name: 'Gaeilge', messages: packga },
  'gl': { name: 'Galego', messages: packgl },
  'he': { name: 'עברית', messages: packhe, rtl: true },
  'hi': { name: 'हिन्दी', messages: packhi },
  'hr': { name: 'Hrvatski', messages: packhr },
  'hu': { name: 'Magyar', messages: packhu },
  'hy': { name: 'Հայերեն', messages: packhy },
  'id': { name: 'Bahasa Indonesia', messages: packid },
  'is': { name: 'Íslenska', messages: packis },
  'it': { name: 'Italiano', messages: packit },
  'ja': { name: '日本語', messages: packja },
  'ka': { name: 'ქართული', messages: packka },
  'ko': { name: '한국어', messages: packko },
  'lb': { name: 'Lëtzebuergesch', messages: packlb },
  'lt': { name: 'Lietuvių', messages: packlt },
  'lv': { name: 'Latviešu', messages: packlv },
  'mk': { name: 'Македонски', messages: packmk },
  'ml': { name: 'മലയാളം', messages: packml },
  'ms': { name: 'Bahasa Melayu', messages: packms },
  'nb': { name: 'Norsk Bokmål', messages: packnb },
  'nl': { name: 'Nederlands', messages: packnl },
  'pl': { name: 'Polski', messages: packpl },
  'pt': { name: 'Português', messages: packpt },
  'ro': { name: 'Română', messages: packro },
  'ru': { name: 'Русский', messages: packru },
  'sk': { name: 'Slovenčina', messages: packsk },
  'sl': { name: 'Slovenščina', messages: packsl },
  'sq': { name: 'Shqip', messages: packsq },
  'sr': { name: 'Српски', messages: packsr },
  'sr-Latn': { name: 'Srpski', messages: packsrLatn },
  'sv': { name: 'Svenska', messages: packsv },
  'ta': { name: 'தமிழ்', messages: packta },
  'te': { name: 'తెలుగు', messages: packte },
  'th': { name: 'ภาษาไทย', messages: packth },
  'tr': { name: 'Türkçe', messages: packtr },
  'uk': { name: 'Українська', messages: packuk },
  'ur': { name: 'اُردُو', messages: packur, rtl: true },
  'vi': { name: 'Tiếng Việt', messages: packvi },
  'zh': { name: '简体中文', messages: packzh },
  'zh-Hant': { name: '繁體中文', messages: packzhHant },
} satisfies Record<string, { name: string; messages: Record<Message, string>; rtl?: boolean }>;

export type Language = keyof typeof catalogs;
export const languages = Object.keys(catalogs) as Language[];
const tags = new Map(languages.map((lang) => [lang.toLowerCase(), lang]));

export function direction(lang: Language): 'rtl' | 'ltr' {
  return 'rtl' in catalogs[lang] ? 'rtl' : 'ltr';
}

export function text(language: Language, key: Message): string {
  return catalogs[language].messages[key];
}

/** Match HA's language tags while keeping existing YAML codes (notably zh) valid. */
export function languageFor(code?: string): Language {
  const tag = code?.trim().toLowerCase().replaceAll('_', '-') ?? '';
  const [base, variant] = tag.split('-');
  if (base === 'zh' && ['hant', 'tw', 'hk', 'mo'].includes(variant)) return 'zh-Hant';
  if (base === 'sr' && variant === 'latn') return 'sr-Latn';
  if (base === 'nn' || base === 'no') return 'nb';
  if (base === 'gsw') return 'de';
  return tags.get(tag) ?? tags.get(base) ?? 'en';
}
