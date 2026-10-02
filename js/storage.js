export const StorageManager = {
  saveGameState(gameKey, stateData) {
    try {
      localStorage.setItem(`arcade_${gameKey}`, JSON.stringify(stateData));
    } catch (e) {
      console.error('Failed to save to localStorage:', e);
    }
  },
  loadGameState(gameKey) {
    try {
      const data = localStorage.getItem(`arcade_${gameKey}`);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error('Failed to load from localStorage:', e);
      return null;
    }
  },
  clearGameState(gameKey) {
    localStorage.removeItem(`arcade_${gameKey}`);
  }
};