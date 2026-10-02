export default class DotsBoxesGame {
  constructor(container, storage) {
    this.container = container;
    this.storage = storage;
    this.key = 'dotsboxes_saves';
    // Grid Creation
    this.dotsX = 5;
    this.dotsY = 5;
    this.numRows = this.dotsY - 1;
    this.numCols = this.dotsX - 1;
    // Settings
    this.gameMode = 'pvh'; // 'pvc' (Computer chooses) | 'pvh' (Human chooses)'
    this.aiLevel = 1;      // 1: Easy, 2: Medium, 3: Hard
    this.currentPlayer = 1;
    this.scores = { 1: 0, 2: 0 };
    this.horizontalLines = [];
    this.verticalLines = [];
    this.boxes = [];
    this.isAiThinking = false;
    this.aiTimer = null;
    this.currentSaveId = null;
  }
  destroy() {
    if (this.aiTimer) {
      clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
  }
  // Menu
  initMenu() {
    this.destroy();
    const saves = this.getSaves();
    let savesHTML = '';
    if (saves.length > 0) {
      savesHTML = `
        <div class="saves-section">
          <h3>Saved Games</h3>
          <div class="saves-list">
            ${saves.map(s => `
              <div class="save-item">
                <div class="save-info">
                  <strong>${this.escapeHtml(s.title || 'Saved Game')}</strong>
                  <small>${s.date} | ${s.gameMode === 'pvc' ? `Computer (Lvl ${s.aiLevel})` : 'Pass & Play'} | Score: ${s.scores ? s.scores[1] : 0}-${s.scores ? s.scores[2] : 0}</small>
                </div>
                <div class="save-actions">
                  <button class="action-btn sm load-btn" data-id="${s.id}">Play</button>
                  <button class="action-btn sm danger del-btn" data-id="${s.id}">Delete</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }
    this.container.innerHTML = `
      <div class="db-menu">
        <h2>Dots & Boxes</h2>
      <p style="color: #94a3b8; text-align: center; margin-bottom: 1.5rem;">Take turns drawing single lines between adjacent dots on a grid to complete 4-sided boxes, earning a point and an extra turn for each box closed.</p>  
        <div class="menu-options">
          <div class="option-group">
            <label>Mode:</label>
            <div class="btn-group">
              <button class="mode-btn ${this.gameMode === 'pvh' ? 'active' : ''}" data-mode="pvh">Human vs Human</button>
              <button class="mode-btn ${this.gameMode === 'pvc' ? 'active' : ''}" data-mode="pvc">Human vs Computer</button>
            </div>
          </div>
          <div class="option-group ai-difficulty-group ${this.gameMode === 'pvc' ? '' : 'hidden'}">
            <label>Computer Difficulty:</label>
            <div class="btn-group">
              <button class="diff-btn ${this.aiLevel === 1 ? 'active' : ''}" data-level="1">Level 1 (Easy)</button>
              <button class="diff-btn ${this.aiLevel === 2 ? 'active' : ''}" data-level="2">Level 2 (Medium)</button>
              <button class="diff-btn ${this.aiLevel === 3 ? 'active' : ''}" data-level="3">Level 3 (Hard)</button>
            </div>
          </div>
          <button id="db-start-btn" class="action-btn primary lg">Start New Game</button>
        </div>
        ${savesHTML}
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
    this.container.querySelector('#db-start-btn').addEventListener('click', () => {
      this.startNewGame();
    });
    this.container.querySelectorAll('.load-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.target.dataset.id;
        const save = this.getSaves().find(s => s.id === id);
        if (save) this.restoreGame(save);
      });
    });
    this.container.querySelectorAll('.del-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.target.dataset.id;
        this.deleteSave(id);
        this.initMenu();
      });
    });
  }
  startNewGame() {
    this.destroy();
    this.currentSaveId = 'db_' + Date.now();
    this.currentPlayer = 1;
    this.scores = { 1: 0, 2: 0 };
    this.isAiThinking = false;
    this.horizontalLines = Array.from({ length: this.dotsY }, () => Array(this.numCols).fill(0));
    this.verticalLines = Array.from({ length: this.numRows }, () => Array(this.dotsX).fill(0));
    this.boxes = Array.from({ length: this.numRows }, () => Array(this.numCols).fill(null));
    this.renderGameBoard();
  }
  //  interaction
  renderGameBoard() {
    const p1Label = "Player 1 (Blue)";
    const p2Label = this.gameMode === 'pvc' ? `Computer Lvl ${this.aiLevel} (Red)` : "Player 2 (Red)";
    this.container.innerHTML = `
      <div class="db-game-container">
        <div class="db-header">
          <div class="player-score p1 ${this.currentPlayer === 1 ? 'active-turn' : ''}">
            <span class="p-name">${p1Label}</span>
            <span class="p-score" id="score-p1">${this.scores[1]}</span>
          </div>
          <div class="player-score p2 ${this.currentPlayer === 2 ? 'active-turn' : ''}">
            <span class="p-name">${p2Label}</span>
            <span class="p-score" id="score-p2">${this.scores[2]}</span>
          </div>
        </div>
        <div class="db-turn-indicator" id="turn-indicator">
          ${this.getTurnText()}
        </div>
        <div class="db-board-wrapper">
          <div class="db-board" id="db-board">
            ${this.generateBoardHTML()}
          </div>
        </div>
        <div class="db-controls">
          <button id="db-save-btn" class="action-btn sm">Save Game</button>
          <button id="db-menu-btn" class="action-btn sm secondary">Menu</button>
        </div>
      </div>
    `;
    this.bindBoardEvents();
    if (this.gameMode === 'pvc' && this.currentPlayer === 2 && !this.isGameOver()) {
      this.triggerAiMove();
    }
  }
  generateBoardHTML() {
    let html = '';
    for (let r = 0; r < this.dotsY; r++) {
      html += `<div class="db-row db-h-row">`;
      for (let c = 0; c < this.dotsX; c++) {
        html += `<div class="db-dot"></div>`;
        if (c < this.numCols) {
          const owner = this.horizontalLines[r][c];
          const lineClass = owner ? `drawn p${owner}` : '';
          html += `<div class="db-line h-line ${lineClass}" data-type="h" data-r="${r}" data-c="${c}"></div>`;
        }
      }
      html += `</div>`;
      if (r < this.numRows) {
        html += `<div class="db-row db-v-row">`;
        for (let c = 0; c < this.dotsX; c++) {
          const owner = this.verticalLines[r][c];
          const lineClass = owner ? `drawn p${owner}` : '';
          html += `<div class="db-line v-line ${lineClass}" data-type="v" data-r="${r}" data-c="${c}"></div>`;
          if (c < this.numCols) {
            const boxOwner = this.boxes[r][c];
            const boxClass = boxOwner ? `filled p${boxOwner}` : '';
            const boxText = boxOwner === 1 ? 'P1' : (boxOwner === 2 ? (this.gameMode === 'pvc' ? '🤖' : 'P2') : '');
            html += `<div class="db-box ${boxClass}" id="box-${r}-${c}">${boxText}</div>`;
          }
        }
        html += `</div>`;
      }
    }
    return html;
  }
  bindBoardEvents() {
    const lines = this.container.querySelectorAll('.db-line:not(.drawn)');
    lines.forEach(line => {
      line.addEventListener('click', (e) => {
        if (this.isGameOver()) return;
        if (this.isAiThinking) return;
        if (this.gameMode === 'pvc' && this.currentPlayer === 2) return;
        const type = e.target.dataset.type;
        const r = parseInt(e.target.dataset.r, 10);
        const c = parseInt(e.target.dataset.c, 10);
        this.makeMove(type, r, c);
      });
    });
    this.container.querySelector('#db-save-btn').addEventListener('click', () => {
      this.showSaveModal();
    });
    this.container.querySelector('#db-menu-btn').addEventListener('click', () => {
      this.destroy();
      this.initMenu();
    });
  }
  showSaveModal() {
    const defaultName = `Game (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`;
    const modalHTML = `
      <div class="modal" id="db-save-modal">
        <div class="modal-content">
          <h3>Save Game</h3>
          <input type="text" id="db-save-title-input" value="${defaultName}" placeholder="Save title...">
          <div class="modal-actions">
            <button id="db-modal-cancel" class="action-btn sm secondary">Cancel</button>
            <button id="db-modal-confirm" class="action-btn sm primary">Save</button>
          </div>
        </div>
      </div>
    `;
    this.container.insertAdjacentHTML('beforeend', modalHTML);
    const modal = this.container.querySelector('#db-save-modal');
    const input = this.container.querySelector('#db-save-title-input');
    this.container.querySelector('#db-modal-cancel').addEventListener('click', () => modal.remove());
    this.container.querySelector('#db-modal-confirm').addEventListener('click', () => {
      const title = input.value.trim() || defaultName;
      this.saveCurrentState(title);
      modal.remove();
      alert('Game Saved Successfully!');
    });
  }
  getTurnText() {
    if (this.isGameOver()) {
      if (this.scores[1] > this.scores[2]) return '🎉 Player 1 Wins!';
      if (this.scores[2] > this.scores[1]) return this.gameMode === 'pvc' ? '🤖 Computer Wins!' : '🎉 Player 2 Wins!';
      return "🤝 It's a Tie!";
    }
    if (this.gameMode === 'pvc' && this.currentPlayer === 2) {
      return '🤖 Computer is thinking...';
    }
    return `Turn: Player ${this.currentPlayer}`;
  }
  // rules
  makeMove(type, r, c) {
    if (type === 'h') {
      if (this.horizontalLines[r][c] !== 0) return false;
      this.horizontalLines[r][c] = this.currentPlayer;
    } else {
      if (this.verticalLines[r][c] !== 0) return false;
      this.verticalLines[r][c] = this.currentPlayer;
    }
    const completedBoxes = this.checkCompletedBoxes(type, r, c);
    if (completedBoxes.length > 0) {
      completedBoxes.forEach(b => {
        this.boxes[b.r][b.c] = this.currentPlayer;
        this.scores[this.currentPlayer]++;
      });
    }
    // Switch turn
    if (completedBoxes.length === 0) {
      this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
    }
    this.updateUI();
    if (this.isGameOver()) {
      return true;
    }
    if (this.gameMode === 'pvc' && this.currentPlayer === 2 && !this.isAiThinking) {
      this.triggerAiMove();
    }
    return true;
  }
  checkCompletedBoxes(type, r, c) {
    const completed = [];
    const isBoxComplete = (br, bc) => {
      if (br < 0 || br >= this.numRows || bc < 0 || bc >= this.numCols) return false;
      return this.horizontalLines[br][bc] !== 0 &&
             this.horizontalLines[br + 1][bc] !== 0 &&
             this.verticalLines[br][bc] !== 0 &&
             this.verticalLines[br][bc + 1] !== 0;
    };
    if (type === 'h') {
      if (r > 0 && isBoxComplete(r - 1, c) && this.boxes[r - 1][c] === null) {
        completed.push({ r: r - 1, c: c });
      }
      if (r < this.numRows && isBoxComplete(r, c) && this.boxes[r][c] === null) {
        completed.push({ r: r, c: c });
      }
    } else {
      if (c > 0 && isBoxComplete(r, c - 1) && this.boxes[r][c - 1] === null) {
        completed.push({ r: r, c: c - 1 });
      }
      if (c < this.numCols && isBoxComplete(r, c) && this.boxes[r][c] === null) {
        completed.push({ r: r, c: c });
      }
    }
    return completed;
  }
  updateUI() {
    const scoreP1 = this.container.querySelector('#score-p1');
    const scoreP2 = this.container.querySelector('#score-p2');
    if (!scoreP1 || !scoreP2) return;
    scoreP1.textContent = this.scores[1];
    scoreP2.textContent = this.scores[2];
    const p1Card = this.container.querySelector('.player-score.p1');
    const p2Card = this.container.querySelector('.player-score.p2');
    if (this.currentPlayer === 1) {
      p1Card.classList.add('active-turn');
      p2Card.classList.remove('active-turn');
    } else {
      p2Card.classList.add('active-turn');
      p1Card.classList.remove('active-turn');
    }
    this.container.querySelector('#turn-indicator').textContent = this.getTurnText();
    const board = this.container.querySelector('#db-board');
    if (board) {
      board.innerHTML = this.generateBoardHTML();
      this.bindBoardEvents();
    }
  }
  isGameOver() {
    return (this.scores[1] + this.scores[2]) === (this.numRows * this.numCols);
  }
  //LEVELS 1, 2, 3
  triggerAiMove() {
    this.isAiThinking = true;
    this.aiTimer = setTimeout(() => {
      this.aiTimer = null;
      if (this.isGameOver() || !this.container.querySelector('#db-board')) {
        this.isAiThinking = false;
        return;
      }
      let move;
      if (this.aiLevel === 1) {
        move = this.getAiMoveLevel1();
      } else if (this.aiLevel === 2) {
        move = this.getAiMoveLevel2();
      } else {
        move = this.getAiMoveLevel3();
      }
      this.isAiThinking = false;
      if (move) {
        this.makeMove(move.type, move.r, move.c);
      }
    }, 400);
  }
  getAllAvailableMoves() {
    const moves = [];
    for (let r = 0; r < this.dotsY; r++) {
      for (let c = 0; c < this.numCols; c++) {
        if (this.horizontalLines[r][c] === 0) moves.push({ type: 'h', r, c });
      }
    }
    for (let r = 0; r < this.numRows; r++) {
      for (let c = 0; c < this.dotsX; c++) {
        if (this.verticalLines[r][c] === 0) moves.push({ type: 'v', r, c });
      }
    }
    return moves;
  }
  // LEVEL 1: Casual / Mostly Random
  getAiMoveLevel1() {
    const moves = this.getAllAvailableMoves();
    if (moves.length === 0) return null;
    const scoringMoves = moves.filter(m => this.countBoxesCompletedByMove(m) > 0);
    if (scoringMoves.length > 0 && Math.random() < 0.3) {
      return scoringMoves[Math.floor(Math.random() * scoringMoves.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }
  // LEVEL 2: Reasonable (Takes points, avoids giving away 3rd sides)
  getAiMoveLevel2() {
    const moves = this.getAllAvailableMoves();
    if (moves.length === 0) return null;
    const scoringMoves = moves.filter(m => this.countBoxesCompletedByMove(m) > 0);
    if (scoringMoves.length > 0) {
      return scoringMoves[Math.floor(Math.random() * scoringMoves.length)];
    }
    const safeMoves = moves.filter(m => !this.createsThirdSide(m));
    if (safeMoves.length > 0) {
      return safeMoves[Math.floor(Math.random() * safeMoves.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }
  // LEVEL 3: Strategic AI (Minimizes chain lengths given away)
  getAiMoveLevel3() {
    const moves = this.getAllAvailableMoves();
    if (moves.length === 0) return null;
    const scoringMoves = moves.filter(m => this.countBoxesCompletedByMove(m) > 0);
    if (scoringMoves.length > 0) {
      scoringMoves.sort((a, b) => this.countBoxesCompletedByMove(b) - this.countBoxesCompletedByMove(a));
      return scoringMoves[0];
    }
    const safeMoves = moves.filter(m => !this.createsThirdSide(m));
    if (safeMoves.length > 0) {
      return safeMoves[Math.floor(Math.random() * safeMoves.length)];
    }
    let bestMove = moves[0];
    let minChainGiven = Infinity;
    for (const move of moves) {
      const chainGiven = this.evaluateChainSizeGiven(move);
      if (chainGiven < minChainGiven) {
        minChainGiven = chainGiven;
        bestMove = move;
      }
    }
    return bestMove;
  }
  getBoxSidesCount(r, c, hState = this.horizontalLines, vState = this.verticalLines) {
    if (r < 0 || r >= this.numRows || c < 0 || c >= this.numCols) return 4;
    let count = 0;
    if (hState[r][c] !== 0) count++;
    if (hState[r + 1][c] !== 0) count++;
    if (vState[r][c] !== 0) count++;
    if (vState[r][c + 1] !== 0) count++;
    return count;
  }
  countBoxesCompletedByMove(move) {
    let count = 0;
    const { type, r, c } = move;
    if (type === 'h') {
      if (r > 0 && this.boxes[r - 1][c] === null && this.getBoxSidesCount(r - 1, c) === 3) count++;
      if (r < this.numRows && this.boxes[r][c] === null && this.getBoxSidesCount(r, c) === 3) count++;
    } else {
      if (c > 0 && this.boxes[r][c - 1] === null && this.getBoxSidesCount(r, c - 1) === 3) count++;
      if (c < this.numCols && this.boxes[r][c] === null && this.getBoxSidesCount(r, c) === 3) count++;
    }
    return count;
  }
  createsThirdSide(move) {
    const { type, r, c } = move;
    if (type === 'h') {
      if (r > 0 && this.boxes[r - 1][c] === null && this.getBoxSidesCount(r - 1, c) === 2) return true;
      if (r < this.numRows && this.boxes[r][c] === null && this.getBoxSidesCount(r, c) === 2) return true;
    } else {
      if (c > 0 && this.boxes[r][c - 1] === null && this.getBoxSidesCount(r, c - 1) === 2) return true;
      if (c < this.numCols && this.boxes[r][c] === null && this.getBoxSidesCount(r, c) === 2) return true;
    }
    return false;
  }
  evaluateChainSizeGiven(move) {
    const hClone = this.horizontalLines.map(row => [...row]);
    const vClone = this.verticalLines.map(row => [...row]);
    if (move.type === 'h') hClone[move.r][move.c] = 2;
    else vClone[move.r][move.c] = 2;
    let chainSize = 0;
    for (let r = 0; r < this.numRows; r++) {
      for (let c = 0; c < this.numCols; c++) {
        if (this.boxes[r][c] === null && this.getBoxSidesCount(r, c, hClone, vClone) === 3) {
          chainSize++;
        }
      }
    }
    return chainSize;
  }
  //Saving & Storage
  getSaves() {
    return this.storage.loadGameState(this.key) || [];
  }
  saveCurrentState(customTitle) {
    const saves = this.getSaves();
    const existingIdx = saves.findIndex(s => s.id === this.currentSaveId);
    const title = customTitle || (existingIdx >= 0 ? saves[existingIdx].title : `Game (${new Date().toLocaleDateString()})`);
    const saveData = {
      id: this.currentSaveId,
      title: title,
      date: new Date().toLocaleDateString(),
      gameMode: this.gameMode,
      aiLevel: this.aiLevel,
      currentPlayer: this.currentPlayer,
      scores: this.scores,
      horizontalLines: this.horizontalLines,
      verticalLines: this.verticalLines,
      boxes: this.boxes
    };
    if (existingIdx >= 0) saves[existingIdx] = saveData;
    else saves.unshift(saveData);
    this.storage.saveGameState(this.key, saves);
  }
  deleteSave(saveId) {
    const saves = this.getSaves().filter(s => s.id !== saveId);
    this.storage.saveGameState(this.key, saves);
  }
  restoreGame(save) {
    this.destroy();
    this.currentSaveId = save.id;
    this.gameMode = save.gameMode;
    this.aiLevel = save.aiLevel;
    this.currentPlayer = save.currentPlayer;
    this.scores = save.scores || { 1: 0, 2: 0 };
    this.horizontalLines = save.horizontalLines;
    this.verticalLines = save.verticalLines;
    this.boxes = save.boxes;
    this.renderGameBoard();
  }
  escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    })[m]);
  }
}