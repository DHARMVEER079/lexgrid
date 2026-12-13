const fs = require('fs');
const path = require('path');
const https = require('https');

const DICTIONARY_URL = 'https://raw.githubusercontent.com/adambom/dictionary/master/dictionary.json';
const OUTPUT_PATH = path.join(__dirname, 'dictionary.json');

console.log('Fetching dictionary from:', DICTIONARY_URL);

https.get(DICTIONARY_URL, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    try {
      console.log('Data received, parsing...');
      const rawDict = JSON.parse(data);
      const cleanedDict = {};
      let originalCount = 0;
      let cleanedCount = 0;

      for (const [word, definition] of Object.entries(rawDict)) {
        originalCount++;
        const cleanWord = word.trim().toLowerCase();

        // Rules for valid grid-game words:
        // 1. Must be entirely alphabetical (a-z)
        // 2. Length must be between 2 and 15 characters
        // 3. No spaces, punctuation, or numbers
        if (/^[a-z]{2,15}$/.test(cleanWord)) {
          // Clean up the definition slightly (remove empty lines, trim)
          const cleanDefinition = definition.trim()
            .replace(/\s+/g, ' ')
            .substring(0, 300); // Truncate very long definitions to save space

          cleanedDict[cleanWord] = cleanDefinition;
          cleanedCount++;
        }
      }

      console.log(`Original dictionary size: ${originalCount} words`);
      console.log(`Filtered game dictionary size: ${cleanedCount} words`);

      fs.writeFileSync(OUTPUT_PATH, JSON.stringify(cleanedDict, null, 2), 'utf-8');
      console.log('Dictionary successfully compiled and saved to:', OUTPUT_PATH);
    } catch (err) {
      console.error('Error parsing dictionary:', err);
    }
  });
}).on('error', (err) => {
  console.error('Error downloading dictionary:', err);
});
