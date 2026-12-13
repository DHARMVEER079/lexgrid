export class TrieNode {
  children: { [key: string]: TrieNode } = {};
  isEndOfWord = false;
  definition?: string;
}

export class Trie {
  private root: TrieNode = new TrieNode();

  /**
   * Inserts a word with its definition into the Trie
   */
  insert(word: string, definition: string): void {
    let node = this.root;
    for (const char of word) {
      if (!node.children[char]) {
        node.children[char] = new TrieNode();
      }
      node = node.children[char];
    }
    node.isEndOfWord = true;
    node.definition = definition;
  }

  /**
   * Returns the node matching the word, or null if not found
   */
  private searchNode(word: string): TrieNode | null {
    let node = this.root;
    for (const char of word) {
      if (!node.children[char]) {
        return null;
      }
      node = node.children[char];
    }
    return node;
  }

  /**
   * Checks if the word exists in the Trie
   */
  has(word: string): boolean {
    const node = this.searchNode(word);
    return node !== null && node.isEndOfWord;
  }

  /**
   * Gets the definition of a word, or undefined if not found
   */
  getDefinition(word: string): string | undefined {
    const node = this.searchNode(word);
    return node?.isEndOfWord ? node.definition : undefined;
  }

  /**
   * Checks if any word starts with the given prefix
   */
  isPrefix(prefix: string): boolean {
    return this.searchNode(prefix) !== null;
  }
}
