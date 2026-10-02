export default class HangmanGame {
  constructor(container, storage) {
    this.container = container;
    this.storage = storage;
    this.gameMode = 'pvc'; // 'pvc' (Computer chooses) | 'pvh' (Human chooses)
    this.aiLevel = 2;      // 1: Easy, 2: Medium, 3: Hard
    this.maxLives = 10;
    this.secretWord = '';
    this.guessedLetters = new Set();
    this.wrongGuesses = 0;
    this.gameOver = false;
    this.isLoading = false;
    // Fallback dictionary in case API is unreachable
    this.fallbackWords = {
      1: ['CAT', 'DOG', 'BIRD', 'FISH', 'TREE', 'BOOK', 'STAR', 'BLUE', 'DUCK', 'FROG'],
      2: ['PLANET', 'GUITAR', 'PENCIL', 'SUMMER', 'SILVER', 'BRIDGE', 'CASTLE', 'FLOWER'],
      3: ['ASTRONAUT', 'BEAUTIFUL', 'CHOCOLATE', 'DIFFERENT', 'KNOWLEDGE', 'MYSTERIOUS']
    };
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }
  destroy() {
    window.removeEventListener('keydown', this.handleKeyDown);
  }
  //  MENU
  initMenu() {
    this.destroy();
    this.container.innerHTML = `
      <div class="hangman-menu">
        <h2>Hangman</h2>
        <div class="menu-options">
          <div class="option-group">
            <label>Word Selector:</label>
            <div class="btn-group">
              <button class="mode-btn ${this.gameMode === 'pvc' ? 'active' : ''}" data-mode="pvc">Computer Chooses Word</button>
              <button class="mode-btn ${this.gameMode === 'pvh' ? 'active' : ''}" data-mode="pvh">Human Chooses Word</button>
            </div>
          </div>
          <div class="option-group ai-difficulty-group ${this.gameMode === 'pvc' ? '' : 'hidden'}">
            <label>Computer Difficulty:</label>
            <div class="btn-group">
              <button class="diff-btn ${this.aiLevel === 1 ? 'active' : ''}" data-level="1">Level 1 (Short)</button>
              <button class="diff-btn ${this.aiLevel === 2 ? 'active' : ''}" data-level="2">Level 2 (Medium)</button>
              <button class="diff-btn ${this.aiLevel === 3 ? 'active' : ''}" data-level="3">Level 3 (Long)</button>
            </div>
          </div>
          <button id="hm-start-btn" class="action-btn primary lg">Start Game</button>
        </div>
      </div>
    `;
    this.bindMenuEvents();
  }
  bindMenuEvents() {
    const modeBtns = this.container.querySelectorAll('.mode-btn');
    const diffGroup = this.container.querySelector('.ai-difficulty-group');
    const diffBtns = this.container.querySelectorAll('.diff-btn');
    modeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        modeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.gameMode = btn.dataset.mode;
        if (this.gameMode === 'pvc') {
          diffGroup.classList.remove('hidden');
        } else {
          diffGroup.classList.add('hidden');
        }
      });
    });
    diffBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        diffBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.aiLevel = parseInt(btn.dataset.level, 10);
      });
    });
    this.container.querySelector('#hm-start-btn').addEventListener('click', () => {
      if (this.gameMode === 'pvh') {
        this.showHumanWordPrompt();
      } else {
        this.startNewGameWithComputerWord();
      }
    });
  }
  // WORD GENERATION
  showHumanWordPrompt() {
    this.container.innerHTML = `
      <div class="hangman-menu">
        <h2>Enter Secret Word</h2>
        <p class="subtitle">Enter a word for Player 2 to guess (A–Z only):</p>
        <div class="word-input-form">
          <input type="password" id="human-word-input" placeholder="Type secret word..." autocomplete="off">
          <button id="toggle-vis-btn" class="action-btn sm secondary">👁️ Show</button>
        </div>
        <div class="menu-actions">
          <button id="hm-back-btn" class="action-btn secondary">Back</button>
          <button id="hm-confirm-word-btn" class="action-btn primary">Start Guessing</button>
        </div>
      </div>
    `;
    const input = this.container.querySelector('#human-word-input');
    const toggleBtn = this.container.querySelector('#toggle-vis-btn');
    toggleBtn.addEventListener('click', () => {
      if (input.type === 'password') {
        input.type = 'text';
        toggleBtn.textContent = '🙈 Hide';
      } else {
        input.type = 'password';
        toggleBtn.textContent = '👁️ Show';
      }
    });
    this.container.querySelector('#hm-back-btn').addEventListener('click', () => this.initMenu());
    this.container.querySelector('#hm-confirm-word-btn').addEventListener('click', () => {
      const cleanWord = input.value.trim().toUpperCase().replace(/[^A-Z]/g, '');
      if (cleanWord.length < 3) {
        alert('Please enter a word with at least 3 letters.');
        return;
      }
      this.startNewGame(cleanWord);
    });
    this.maxLives = 8
  }
  async startNewGameWithComputerWord() {
    this.isLoading = true;
    this.container.innerHTML = `
      <div class="hangman-menu">
        <h2>Loading Word...</h2>
      </div>
    `;
    let word = '';
    try {
      let minLen = 4, maxLen = 5;
      if (this.aiLevel === 2) { minLen = 6; maxLen = 7; }
      if (this.aiLevel === 3) { minLen = 8; maxLen = 12; }
        console.log("level: " + this.aiLevel);
      const response = await fetch(`https://random-word-api.herokuapp.com/word?length=${Math.floor(Math.random() * (maxLen - minLen + 1)) + minLen}`);
      console.log(response)
      if (response.ok) {
        const data = await response.json();
        console.log("Fetching word...");
        if (data && data[0]) {
          word = data[0].toUpperCase().replace(/[^A-Z]/g, '');
          console.log(word);
        }
        console.log("Word fetched:", word);
      }
    } catch (e) {
      console.warn('Dictionary API failed, using fallback list:', e);
    }
    if (!word) {
      const pool = this.fallbackWords[this.aiLevel];
      word = pool[Math.floor(Math.random() * pool.length)];
    console.log("Using fallback word:", word);
    }
if (this.aiLevel === 1) this.maxLives = 10;
else if (this.aiLevel === 2) this.maxLives = 8;
else if (this.aiLevel === 3) this.maxLives = 6;
    this.isLoading = false;
    this.startNewGame(word);
  }
  // LOGIC
  startNewGame(word) {
    this.destroy();
    this.secretWord = word;
    this.guessedLetters = new Set();
    this.wrongGuesses = 0;
    this.gameOver = false;
    this.renderGameBoard();
    window.addEventListener('keydown', this.handleKeyDown);
  }
  renderGameBoard() {
    this.container.innerHTML = `
      <div class="hangman-container">    
        <div class="hm-header">
          <div class="hm-info">
            <span>Lives Left: <strong id="lives-count" class="lives">${this.maxLives - this.wrongGuesses}</strong></span>
          </div>
        </div>
        <div class="hm-board">
          <div class="hm-canvas-wrapper">
            <canvas id="hm-canvas" width="200" height="220"></canvas>
          </div>
          <div class="hm-word-display" id="word-display">
            ${this.getWordDisplayHTML()}
          </div>
        </div>
        <div class="hm-keyboard" id="keyboard">
          ${this.generateKeyboardHTML()}
        </div>
        <div class="hm-controls">
          <button id="hm-reset-btn" class="action-btn sm">Restart</button>
          <button id="hm-menu-btn" class="action-btn sm secondary">Menu</button>
        </div>
      </div>
    `;
    this.drawHangman();
    this.bindBoardEvents();
  }
  getWordDisplayHTML() {
    return this.secretWord.split('').map(letter => {
      const isRevealed = this.guessedLetters.has(letter) || this.gameOver;
      console.log("Updating word display...");
      const letterClass = isRevealed ? (this.guessedLetters.has(letter) ? 'revealed' : 'missed') : '';
      return `<div class="letter-slot ${letterClass}">${isRevealed ? letter : ''}</div>`;
    }).join('');
  }
  generateKeyboardHTML() {
    const rows = [
      ['Q','W','E','R','T','Y','U','I','O','P'],
      ['A','S','D','F','G','H','J','K','L'],
      ['Z','X','C','V','B','N','M']
    ];
    return rows.map(row => `
      <div class="hm-kb-row">
        ${row.map(letter => {
          const isGuessed = this.guessedLetters.has(letter);
          return `<button class="hm-key ${isGuessed ? 'guessed' : ''}" data-key="${letter}" ${isGuessed || this.gameOver ? 'disabled' : ''}>${letter}</button>`;
        }).join('')}
      </div>
    `).join('');
  }
  bindBoardEvents() {
    this.container.querySelectorAll('.hm-key').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const letter = e.target.dataset.key;
        this.makeGuess(letter);
      });
    });
    this.container.querySelector('#hm-reset-btn').addEventListener('click', () => {
        console.log("Resetting game...");
      if (this.gameMode === 'pvh') this.showHumanWordPrompt();
      else this.startNewGameWithComputerWord();
    });
    this.container.querySelector('#hm-menu-btn').addEventListener('click', () => this.initMenu());
  }
  handleKeyDown(e) {
    if (this.gameOver || this.isLoading) return;
    const key = e.key.toUpperCase();
    if (/^[A-Z]$/.test(key)) {
      this.makeGuess(key);
    }
  }
  makeGuess(letter) {
    if (this.guessedLetters.has(letter) || this.gameOver) return;
    this.guessedLetters.add(letter);
    console.log("Making guess:", letter);
    if (!this.secretWord.includes(letter)) {
      this.wrongGuesses++;
    }
    const isWon = this.secretWord.split('').every(char => this.guessedLetters.has(char));
    const isLost = this.wrongGuesses >= this.maxLives;
    if (isWon || isLost) {
      this.gameOver = true;
    }
    this.updateUI(isWon, isLost);
  }
  updateUI(isWon, isLost) {
    const livesEl = this.container.querySelector('#lives-count');
    if (livesEl) livesEl.textContent = Math.max(0, this.maxLives - this.wrongGuesses);
    console.log("Updating lives count:", Math.max(0, this.maxLives - this.wrongGuesses));
    const wordDisplay = this.container.querySelector('#word-display');
    if (wordDisplay) wordDisplay.innerHTML = this.getWordDisplayHTML();
    console.log("Updating word display...");
    const keyboard = this.container.querySelector('#keyboard');
    if (keyboard) keyboard.innerHTML = this.generateKeyboardHTML();
    this.drawHangman();
    this.bindBoardEvents();
    console.log("Updating UI...");
    if (isWon || isLost) {
      setTimeout(() => {
        alert(isWon ? '🎉 You Win! Great job!' : `☠️ Game Over! The word was: ${this.secretWord}`);
      }, 200);
    }
  }
  // CANVAS DRAWING (HANGMAN FIGURE)
  drawHangman() {
    const canvas = this.container.querySelector('#hm-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    console.log("Drawing hangman...");
    // Guillotine
    ctx.beginPath();
    ctx.moveTo(20, 200);
    ctx.lineTo(180, 200); //Base
    ctx.moveTo(50, 200);
    ctx.lineTo(50, 20);   // Post
    ctx.lineTo(130, 20);  // Beam
    ctx.lineTo(130, 40);  // Rope
    ctx.stroke();
    console.log("Drawing hangman...");
    // Body parts
    if (this.wrongGuesses >= 1) { // Head
      ctx.beginPath();
      ctx.arc(130, 55, 15, 0, Math.PI * 2);
      ctx.stroke();
      console.log("Drawing head...");
    }
    if (this.wrongGuesses >= 2) { // Body
      ctx.beginPath();
      ctx.moveTo(130, 70);
      ctx.lineTo(130, 130);
      ctx.stroke();
      console.log("Drawing body...");
    }
    if (this.wrongGuesses >= 3) { // Left Arm
      ctx.beginPath();
      ctx.moveTo(130, 85);
      ctx.lineTo(105, 110);
      ctx.stroke();
      console.log("Drawing left arm...");
    }
    if (this.wrongGuesses >= 4) { // Right Arm
      ctx.beginPath();
      ctx.moveTo(130, 85);
      ctx.lineTo(155, 110);
      ctx.stroke();
      console.log("Drawing right arm...");
    }
    if (this.wrongGuesses >= 5) { // Left Leg
      ctx.beginPath();
      ctx.moveTo(130, 130);
      ctx.lineTo(105, 170);
      ctx.stroke();
      console.log("Drawing left leg...");
    }
    if (this.wrongGuesses >= 6) { // Right Leg
      ctx.beginPath();
      ctx.moveTo(130, 130);
      ctx.lineTo(155, 170);
      ctx.stroke();
      console.log("Drawing right leg...");
    }
    if (this.aiLevel === 2 && this.wrongGuesses >= 7) { //Both Eyes
      ctx.beginPath();
      ctx.arc(125, 50, 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(135, 50, 3, 0, Math.PI * 2);
      ctx.stroke();
      console.log("Drawing both eyes...");
    } else if (this.aiLevel === 1 && this.wrongGuesses >= 7) { // Left Eye
      ctx.beginPath();
      ctx.arc(125, 50, 3, 0, Math.PI * 2);
      ctx.stroke();
      console.log("Drawing left eye..."); 
    }
    if (this.aiLevel === 2 && this.wrongGuesses >= 8) { // Mouth
      ctx.beginPath();
      ctx.arc(130, 60, 7, 0, Math.PI);
      ctx.stroke();
      console.log("Drawing mouth...");
    } else if (this.aiLevel === 1 && this.wrongGuesses >= 8) { // Right Eye
      ctx.beginPath();
      ctx.arc(135, 50, 3, 0, Math.PI * 2);
      ctx.stroke();
      console.log("Drawing right eye...");
    }
    if (this.aiLevel === 1 && this.wrongGuesses >= 9) { // Mouth
      ctx.beginPath();
      ctx.arc(130, 60, 7, 0, Math.PI);
      ctx.stroke();
      console.log("Drawing mouth...");
    }
    if (this.aiLevel === 1 && this.wrongGuesses >= 10) { // Hair
      ctx.beginPath();
      ctx.arc(130, 68, 30, 0, Math.PI, true);
      ctx.stroke();
      console.log("Drawing hair...");
    }
  }
  }