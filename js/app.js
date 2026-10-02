import { StorageManager } from './storage.js';
class AppController {
  constructor() {
    this.homeScreen = document.getElementById('home-screen');
    this.gameScreen = document.getElementById('game-screen');
    this.homeBtn = document.getElementById('home-btn');
    this.viewport = document.getElementById('game-viewport');
    this.currentGame = null;
    this.init();
  }
  init() {
    document.querySelectorAll('.game-card').forEach(card => {
      card.addEventListener('click', () => {
        const game = card.dataset.game;
        this.loadGame(game);
      });
    });
    this.homeBtn.addEventListener('click', () => this.showHome());
  }
  showHome() {
    this.homeScreen.classList.remove('hidden');
    this.gameScreen.classList.add('hidden');
    this.homeBtn.classList.add('hidden');
    this.viewport.innerHTML = '';
    this.currentGame = null;
  }
  async loadGame(gameKey) {
    this.homeScreen.classList.add('hidden');
    this.gameScreen.classList.remove('hidden');
    this.homeBtn.classList.remove('hidden');
    try {
      const module = await import(`./games/${gameKey}.js`);
      this.currentGame = new module.default(this.viewport, StorageManager);
      this.currentGame.initMenu();
    } catch (err) {
      console.error(`Failed to load module for ${gameKey}:`, err);
      this.viewport.innerHTML = `<p style="color:red; padding: 2rem;">under construction sorry!</p>`;
    }
  }
}
document.addEventListener('DOMContentLoaded', () => new AppController());