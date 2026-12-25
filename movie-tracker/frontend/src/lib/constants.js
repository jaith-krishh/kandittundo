// The genre names the backend stores (see backend/lib/genreCache.js)
export const GENRES = [
  'Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary',
  'Drama', 'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery',
  'Romance', 'Sci-Fi', 'Thriller', 'War', 'Western'
];

// Original languages offered as filters, most used first and the rest A-Z
export const POPULAR_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'kn', label: 'Kannada' }
];
export const MORE_LANGUAGES = [
  { code: 'zh', label: 'Chinese' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'it', label: 'Italian' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'ru', label: 'Russian' },
  { code: 'es', label: 'Spanish' },
  { code: 'th', label: 'Thai' },
  { code: 'tr', label: 'Turkish' }
];
export const LANGUAGES = [...POPULAR_LANGUAGES, ...MORE_LANGUAGES];

const displayName = (type) => {
  const names = new Intl.DisplayNames(['en'], { type });
  return (code) => {
    try { return names.of(code); } catch { return code; }
  };
};
export const languageName = displayName('language');
export const countryName = displayName('region');

// Countries TMDB has "where to watch" data for
export const COUNTRIES = `AE AR AT AU BE BG BR CA CH CL CO CZ DE DK EE EG ES FI FR GB GR HK HR HU ID IE IL IN IS IT
  JP KR KW LT LV MX MY NG NL NO NZ PE PH PK PL PT QA RO RS SA SE SG SI SK TH TR TW UA US ZA`
  .split(/\s+/)
  .map(code => ({ code, label: countryName(code) }))
  .sort((a, b) => a.label.localeCompare(b.label));
