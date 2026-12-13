import { Trie } from './Trie';
import { stem } from './Stemmer';
import { WordScanner } from './WordScanner';
import { Scorer } from './Scorer';

describe('LexGrid Core Game Engine Unit Tests', () => {
  let trie: Trie;
  let scanner: WordScanner;
  let scoredWords: Set<string>;
  let scoredStems: Set<string>;

  beforeEach(() => {
    trie = new Trie();
    // Pre-populate with standard words and definitions for testing
    const testVocab: { [key: string]: string } = {
      ant: 'A small social insect.',
      anti: 'A prefix meaning against.',
      antic: 'A playful trick or prank.',
      antics: 'Plural of antic.',
      dog: 'A common domesticated carnivorous mammal.',
      dogs: 'Plural of dog.',
      play: 'Engage in activity for enjoyment.',
      playing: 'Act of playing.',
      cats: 'Felines.',
      cat: 'A small domesticated carnivorous mammal.',
      ab: 'The fifth month of the Jewish year.',
      ba: 'To kiss. [Obs.]',
      so: 'Provided that.',
      os: 'A bone.',
      to: 'Preposition indicating direction.',
    };

    for (const [word, def] of Object.entries(testVocab)) {
      trie.insert(word, def);
    }

    scanner = new WordScanner(trie);
    scoredWords = new Set<string>();
    scoredStems = new Set<string>();
  });

  describe('Trie', () => {
    it('should correctly insert and lookup words', () => {
      expect(trie.has('ant')).toBe(true);
      expect(trie.has('dog')).toBe(true);
      expect(trie.has('cat')).toBe(true);
      expect(trie.has('fake')).toBe(false);
    });

    it('should return definitions', () => {
      expect(trie.getDefinition('ant')).toBe('A small social insect.');
      expect(trie.getDefinition('fake')).toBeUndefined();
    });

    it('should correctly identify prefixes', () => {
      expect(trie.isPrefix('an')).toBe(true);
      expect(trie.isPrefix('pl')).toBe(true);
      expect(trie.isPrefix('xyz')).toBe(false);
    });
  });

  describe('Porter Stemmer', () => {
    it('should stem plurals to singular forms', () => {
      expect(stem('dogs')).toBe('dog');
      expect(stem('cats')).toBe('cat');
      expect(stem('caresses')).toBe('caress');
    });

    it('should stem grammatical suffixes', () => {
      expect(stem('playing')).toBe('plai');
      expect(stem('played')).toBe('plai');
      expect(stem('play')).toBe('plai');
    });

    it('should not overstem different words', () => {
      expect(stem('antic')).toBe('antic');
      expect(stem('anti')).toBe('anti');
      expect(stem('ant')).toBe('ant');
    });
  });

  describe('Scorer', () => {
    it('should calculate points based on word length', () => {
      expect(Scorer.calculatePoints('ant')).toBe(3);
      expect(Scorer.calculatePoints('anticipate')).toBe(10);
      expect(Scorer.calculatePoints('a')).toBe(0); // Under 2 chars = 0 points
    });
  });

  describe('Word Scanner & Game Rules', () => {
    it('should detect horizontal words left-to-right only and not right-to-left', () => {
      // Grid configuration: 5x5
      const grid: (string | null)[][] = [
        [null, null, null, null, null],
        [null, 'a', 'n', null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
      ];

      // Player completes "ant" by writing "t" at (1, 3)
      grid[1][3] = 't';

      const words = scanner.scan(grid, 1, 3, scoredWords, scoredStems);
      const activeWords = words.filter((w) => w.isNew);

      expect(activeWords).toHaveLength(1);
      expect(activeWords[0]?.word).toBe('ANT');
      expect(activeWords[0]?.points).toBe(3);
      expect(scoredWords.has('ant')).toBe(true);
      expect(scoredStems.has('ant')).toBe(true);
    });

    it('should ignore reverse words (AB/BA and SO/OS cases)', () => {
      const grid: (string | null)[][] = [
        ['A', null, null, null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
      ];

      // Placing B forms AB (left-to-right), should NOT also score BA (right-to-left)
      grid[0][1] = 'B';
      const firstWords = scanner.scan(grid, 0, 1, scoredWords, scoredStems).filter((w) => w.isNew);
      expect(firstWords).toHaveLength(1);
      expect(firstWords[0].word).toBe('AB');
      expect(firstWords[0].points).toBe(2);

      // Placing S then O forms SO (left-to-right), should NOT also score OS (right-to-left)
      grid[0][2] = 'S';
      scanner.scan(grid, 0, 2, scoredWords, scoredStems);
      grid[0][3] = 'O';
      const thirdWords = scanner.scan(grid, 0, 3, scoredWords, scoredStems).filter((w) => w.isNew);
      expect(thirdWords).toHaveLength(1);
      expect(thirdWords[0].word).toBe('SO');
      expect(thirdWords[0].points).toBe(2);
    });

    it('should not detect words written strictly right-to-left', () => {
      const grid: (string | null)[][] = [
        [null, 'T', 'N', null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
      ];

      // Writing A at (0, 3) makes T-N-A left-to-right (A-N-T right-to-left)
      grid[0][3] = 'A';
      const words = scanner.scan(grid, 0, 3, scoredWords, scoredStems).filter((w) => w.isNew);
      expect(words).toHaveLength(0);
    });

    it('should detect diagonal left-to-right (bottom-left to top-right) and reject right-to-left', () => {
      const grid: (string | null)[][] = [
        [null, null, null, null, null],
        [null, null, null, null, null],
        [null, 'N', null, null, null],
        ['A', null, null, null, null],
        [null, null, null, null, null],
      ];

      // Placing T at (1, 2) completes ANT bottom-left to top-right (left-to-right)
      grid[1][2] = 'T';
      const words = scanner.scan(grid, 1, 2, scoredWords, scoredStems).filter((w) => w.isNew);
      expect(words).toHaveLength(1);
      expect(words[0].word).toBe('ANT');
    });

    it('should award points for only ONE largest word per turn across multiple axes', () => {
      const grid: (string | null)[][] = [
        [null, null, null, null, null],
        ['C', 'A', null, null, null],
        [null, null, 'O', null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
      ];

      // Placing T at (1, 2) completes CAT horizontally (3 pts) and TO vertically (2 pts)
      grid[1][2] = 'T';
      const words = scanner.scan(grid, 1, 2, scoredWords, scoredStems);
      const newWords = words.filter((w) => w.isNew);

      expect(newWords).toHaveLength(1);
      expect(newWords[0].word).toBe('CAT');
      expect(newWords[0].points).toBe(3);
      expect(scoredWords.has('cat')).toBe(true);
      expect(scoredWords.has('to')).toBe(false);
    });

    it('should prevent plural scoring (Plural Rule)', () => {
      const grid: (string | null)[][] = [
        [null, null, null, null, null],
        [null, 'd', 'o', 'g', null],
        [null, null, null, null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
      ];

      // Mark "dog" as already scored
      scoredWords.add('dog');
      scoredStems.add('dog');

      // Player writes 's' at (1, 4) to make "dogs"
      grid[1][4] = 's';

      const words = scanner.scan(grid, 1, 4, scoredWords, scoredStems);
      const isNewWord = words.find((w) => w.word === 'DOGS' && w.isNew);
      const rejectedWord = words.find((w) => w.word === 'DOGS' && !w.isNew);

      expect(isNewWord).toBeUndefined();
      expect(rejectedWord).toBeDefined();
      expect(rejectedWord?.rejectedReason).toBe('plural_suffix_rule');
    });

    it('should allow genuine extensions that change the root stem', () => {
      const grid: (string | null)[][] = [
        [null, null, null, null, null],
        [null, 'a', 'n', 't', null],
        [null, null, null, null, null],
        [null, null, null, null, null],
        [null, null, null, null, null],
      ];

      // Mark "ant" as scored
      scoredWords.add('ant');
      scoredStems.add('ant');

      // Player writes 'i' at (1, 4) to make "anti"
      grid[1][4] = 'i';

      const words = scanner.scan(grid, 1, 4, scoredWords, scoredStems);
      const activeWord = words.find((w) => w.isNew);

      expect(activeWord).toBeDefined();
      expect(activeWord?.word).toBe('ANTI');
      expect(activeWord?.points).toBe(4);
    });
  });
});
