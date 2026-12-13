/**
 * Simple Scorer logic.
 * Calculates points for a formed word.
 */
export class Scorer {
  /**
   * Calculates points based on word length.
   * 2 letters = 2 points
   * 3 letters = 3 points
   * ...
   * N letters = N points
   */
  static calculatePoints(word: string): number {
    const cleanWord = word.trim();
    if (cleanWord.length < 2) return 0;
    return cleanWord.length;
  }
}
