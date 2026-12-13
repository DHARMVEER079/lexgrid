/**
 * A TypeScript implementation of the Porter Stemmer algorithm.
 * Used to stem English words to their base form.
 */
export function stem(word: string): string {
  let w = word.toLowerCase().trim();
  if (w.length < 3) return w;

  const vowels = 'aeiou';
  const isVowel = (i: number): boolean => vowels.includes(w[i]);

  const hasVowel = (str: string): boolean => {
    for (let i = 0; i < str.length; i++) {
      if (vowels.includes(str[i])) return true;
    }
    return false;
  };

  // Step 1a
  if (w.endsWith('sses')) {
    w = w.slice(0, -2); // caresses -> caress
  } else if (w.endsWith('ies')) {
    w = w.slice(0, -3) + 'i'; // ponies -> poni
  } else if (w.endsWith('ss')) {
    // do nothing
  } else if (w.endsWith('s')) {
    const stemPart = w.slice(0, -1);
    // Don't stem if it's "is", "as", "us", etc.
    if (hasVowel(stemPart)) {
      w = stemPart; // cats -> cat
    }
  }

  // Step 1b
  if (w.endsWith('eed')) {
    const stemPart = w.slice(0, -3);
    if (stemPart.length > 0 && hasVowel(stemPart)) {
      w = w.slice(0, -1); // agreed -> agree
    }
  } else if (w.endsWith('ed')) {
    const stemPart = w.slice(0, -2);
    if (hasVowel(stemPart)) {
      w = stemPart;
      w = handleDoubleConsonants(w);
    }
  } else if (w.endsWith('ing')) {
    const stemPart = w.slice(0, -3);
    if (hasVowel(stemPart)) {
      w = stemPart;
      w = handleDoubleConsonants(w);
    }
  }

  // Step 1c: y -> i if there is another vowel in the stem
  if (w.endsWith('y')) {
    const stemPart = w.slice(0, -1);
    if (hasVowel(stemPart)) {
      w = stemPart + 'i'; // happily -> happili (stem match)
    }
  }

  // Step 2: Derivational suffixes
  const step2Suffixes = [
    { suffix: 'ational', repl: 'ate' },
    { suffix: 'tional', repl: 'tion' },
    { suffix: 'izer', repl: 'ize' },
    { suffix: 'alli', repl: 'al' },
    { suffix: 'entli', repl: 'ent' },
    { suffix: 'eli', repl: 'e' },
    { suffix: 'ousli', repl: 'ous' },
    { suffix: 'alism', repl: 'al' },
    { suffix: 'ation', repl: 'ate' },
    { suffix: 'aliti', repl: 'al' },
    { suffix: 'iviti', repl: 'ive' },
    { suffix: 'biliti', repl: 'ble' }
  ];

  for (const item of step2Suffixes) {
    if (w.endsWith(item.suffix)) {
      const stemPart = w.slice(0, -item.suffix.length);
      if (hasVowel(stemPart)) {
        w = stemPart + item.repl;
        break;
      }
    }
  }

  // Step 3
  const step3Suffixes = [
    { suffix: 'icate', repl: 'ic' },
    { suffix: 'ative', repl: '' },
    { suffix: 'alize', repl: 'al' },
    { suffix: 'iciti', repl: 'ic' },
    { suffix: 'ical', repl: 'ic' },
    { suffix: 'ful', repl: '' },
    { suffix: 'ness', repl: '' }
  ];

  for (const item of step3Suffixes) {
    if (w.endsWith(item.suffix)) {
      const stemPart = w.slice(0, -item.suffix.length);
      if (hasVowel(stemPart)) {
        w = stemPart + item.repl;
        break;
      }
    }
  }

  // Step 4: Suffixes -er, -est, -ly
  if (w.endsWith('er') || w.endsWith('ly')) {
    const suffixLen = w.endsWith('er') ? 2 : 2;
    const stemPart = w.slice(0, -suffixLen);
    if (hasVowel(stemPart) && stemPart.length > 2) {
      w = stemPart;
      w = handleDoubleConsonants(w);
    }
  } else if (w.endsWith('est')) {
    const stemPart = w.slice(0, -3);
    if (hasVowel(stemPart) && stemPart.length > 2) {
      w = stemPart;
      w = handleDoubleConsonants(w);
    }
  }

  return w;
}

function handleDoubleConsonants(w: string): string {
  // If word ends in at, bl, or iz, add e
  if (w.endsWith('at') || w.endsWith('bl') || w.endsWith('iz')) {
    return w + 'e'; // e.g. congratulat -> congratulate
  }
  
  // If word ends in a double consonant, remove the last character
  // (unless it ends in l, s, or z)
  const len = w.length;
  if (len > 2 && w[len - 1] === w[len - 2]) {
    const lastChar = w[len - 1];
    if (!['l', 's', 'z'].includes(lastChar)) {
      return w.slice(0, -1); // e.g. hopp -> hop
    }
  }
  return w;
}
