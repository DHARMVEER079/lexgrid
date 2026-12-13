import { Trie } from './Trie';
import { stem } from './Stemmer';

export interface FormedWord {
  word: string;
  definition: string;
  points: number;
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
  direction: string;
  isNew: boolean;
  rejectedReason?: 'duplicate' | 'plural_suffix_rule' | 'single_largest_word_rule';
}

export class WordScanner {
  private trie: Trie;

  constructor(trie: Trie) {
    this.trie = trie;
  }

  /**
   * Scans the grid for newly formed words covering the cell (row, col)
   */
  scan(
    grid: (string | null)[][],
    row: number,
    col: number,
    scoredWords: Set<string>,
    scoredStems: Set<string>
  ): FormedWord[] {
    const numRows = grid.length;
    const numCols = grid[0].length;
    const placedLetter = grid[row][col];

    if (!placedLetter) return [];

    const axes = [
      { dRow: 0, dCol: 1, name: 'horizontal' }, // left-to-right only
      { dRow: 1, dCol: 0, name: 'vertical' }, // top-to-bottom only
      { dRow: 1, dCol: 1, name: 'diagonal-main' }, // top-left-to-bottom-right (left-to-right)
      { dRow: -1, dCol: 1, name: 'diagonal-anti' }, // bottom-left-to-top-right (left-to-right)
    ];

    const results: FormedWord[] = [];

    for (const axis of axes) {
      // Find contiguous segment of letters along the axis passing through (row, col)
      let stepsBack = 0;
      while (true) {
        const nextR = row - (stepsBack + 1) * axis.dRow;
        const nextC = col - (stepsBack + 1) * axis.dCol;
        if (
          nextR >= 0 &&
          nextR < numRows &&
          nextC >= 0 &&
          nextC < numCols &&
          grid[nextR][nextC] !== null &&
          grid[nextR][nextC] !== ''
        ) {
          stepsBack++;
        } else {
          break;
        }
      }

      let stepsFwd = 0;
      while (true) {
        const nextR = row + (stepsFwd + 1) * axis.dRow;
        const nextC = col + (stepsFwd + 1) * axis.dCol;
        if (
          nextR >= 0 &&
          nextR < numRows &&
          nextC >= 0 &&
          nextC < numCols &&
          grid[nextR][nextC] !== null &&
          grid[nextR][nextC] !== ''
        ) {
          stepsFwd++;
        } else {
          break;
        }
      }

      const segmentLen = stepsBack + stepsFwd + 1;
      if (segmentLen < 2) continue; // Words must be at least 2 letters

      // Map segment to coordinates
      const coords: { r: number; c: number; letter: string }[] = [];
      for (let i = -stepsBack; i <= stepsFwd; i++) {
        const r = row + i * axis.dRow;
        const c = col + i * axis.dCol;
        coords.push({ r, c, letter: grid[r][c] as string });
      }

      const placedIndexInSegment = stepsBack;
      const axisCandidates: FormedWord[] = [];

      // Extract all substrings that cover the placed index
      for (let start = 0; start < segmentLen; start++) {
        for (let end = start + 1; end < segmentLen; end++) {
          // Subsegment covers the placed letter index?
          if (start <= placedIndexInSegment && placedIndexInSegment <= end) {
            const len = end - start + 1;
            if (len < 2) continue;

            // Forward direction only (left-to-right / top-to-bottom)
            let fwdWord = '';
            for (let k = start; k <= end; k++) {
              fwdWord += coords[k].letter;
            }
            fwdWord = fwdWord.toLowerCase();

            if (this.trie.has(fwdWord)) {
              const def = this.trie.getDefinition(fwdWord) || 'No definition available.';
              const pts = len; // 2 letters = 2 pts, 3 letters = 3 pts, etc.
              const startCoord = coords[start];
              const endCoord = coords[end];

              axisCandidates.push({
                word: fwdWord.toUpperCase(),
                definition: def,
                points: pts,
                startRow: startCoord.r,
                startCol: startCoord.c,
                endRow: endCoord.r,
                endCol: endCoord.c,
                direction: `${axis.name}-fwd`,
                isNew: true,
              });
            }
          }
        }
      }

      // Per axis, keep only the single longest valid word formed along that axis
      if (axisCandidates.length > 0) {
        axisCandidates.sort((a, b) => b.word.length - a.word.length);
        results.push(axisCandidates[0]);
      }
    }

    // Filter duplicates and stem matches, and award points for at most ONE largest word per turn
    const finalFormed: FormedWord[] = [];
    let awardedWinner = false;

    // Sort axis winners by length descending so the largest word is evaluated first
    results.sort((a, b) => b.word.length - a.word.length);

    for (const item of results) {
      const lowerWord = item.word.toLowerCase();
      const wordStem = stem(lowerWord);

      if (scoredWords.has(lowerWord)) {
        item.isNew = false;
        item.rejectedReason = 'duplicate';
        finalFormed.push(item);
      } else if (scoredStems.has(wordStem)) {
        item.isNew = false;
        item.rejectedReason = 'plural_suffix_rule';
        finalFormed.push(item);
      } else if (awardedWinner) {
        // Only the single largest valid new word per turn scores; do not mark this word as scored
        item.isNew = false;
        item.rejectedReason = 'single_largest_word_rule';
        finalFormed.push(item);
      } else {
        // Valid, brand new largest word for this turn!
        awardedWinner = true;
        scoredWords.add(lowerWord);
        scoredStems.add(wordStem);
        item.isNew = true;
        finalFormed.push(item);
      }
    }

    return finalFormed;
  }
}
