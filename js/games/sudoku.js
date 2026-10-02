export default class SudokuGame {
  constructor(container, storage) {
    this.container = container;
    this.storage = storage;
    this.key = 'sudoku_saves';
    this.grid = Array(81).fill(0);
    this.solution = Array(81).fill(0);
    this.userGrid = Array(81).fill(0);
    this.revealedCells = Array(81).fill(false);
    this.notes = Array.from({ length: 81 }, () => []);
    this.selectedCell = null;
    this.pencilMode = false;
    this.autoCheck = false;
    this.hideTimer = false;
    this.timer = 0;
    this.timerInterval = null;
    this.currentSaveId = null;
    this.handleKeyDown = this.handleKeyDown.bind(this);
  }
  destroy() {
    this.stopTimer();
    window.removeEventListener('keydown', this.handleKeyDown);
  }
  // MENU & SAVES MANAGEMENT
  initMenu() {
    this.destroy();
    const saves = this.getSaves();
    let savesHTML = '';
    if (saves.length > 0) {
      savesHTML = `
        <div class="saves-section" style="margin-top: 1.5rem; width: 100%;">
          <h3>Saved Games</h3>
          <div class="saves-list" style="display: flex; flex-direction: column; gap: 0.5rem; margin-top: 0.5rem;">
            ${saves.map(s => `
              <div class="save-item" style="display: flex; justify-content: space-between; align-items: center; background: var(--card-bg); padding: 0.75rem 1rem; border-radius: 6px; border: 1px solid #334155;">
                <div class="save-info" style="display: flex; flex-direction: column; text-align: left;">
                  <strong>${this.escapeHtml(s.title || 'Untitled Puzzle')}</strong>
                  <small style="color: #94a3b8;">${s.date} | Time: ${this.formatTime(s.timer || 0)}</small>
                </div>
                <div class="save-actions" style="display: flex; gap: 0.5rem;">
                  <button class="action-btn sm load-btn" data-id="${s.id}">Play</button>
                  <button class="action-btn sm danger del-btn" data-id="${s.id}">Delete</button>
                </div>
              </div>
            `).join('')}
          </div>
          <button id="btn-clear-all" class="action-btn danger-outline" style="margin-top: 1rem; width: 100%;">Clear All History</button>
        </div>
      `;
    }
    this.container.innerHTML = `
      <div class="sudoku-menu" style="display: flex; flex-direction: column; align-items: center; max-width: 500px; margin: 1.5rem auto; padding: 1rem;">
        <h2>Sudoku</h2>
        <p style="color: #94a3b8; text-align: center; margin-bottom: 1.5rem;">Fill the 9x9 grid so every row, column, and 3x3 box contains digits 1-9.</p>
        <div class="difficulty-select" style="width: 100%; text-align: center;">
          <h3>Start New Game</h3>
          <div class="btn-group" style="display: flex; gap: 0.5rem; justify-content: center; margin-top: 0.5rem;">
            <button class="action-btn" data-diff="1">Level 1 (Easy)</button>
            <button class="action-btn" data-diff="2">Level 2 (Medium)</button>
            <button class="action-btn" data-diff="3">Level 3 (Hard)</button>
          </div>
        </div>
        ${savesHTML}
      </div>
    `;
    this.bindMenuEvents();
  }
  bindMenuEvents() {
    this.container.querySelectorAll('[data-diff]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const level = parseInt(e.currentTarget.dataset.diff, 10);
        this.startNewGame(level);
      });
    });
    this.container.querySelectorAll('.load-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        const save = this.getSaves().find(s => s.id === id);
        if (save) this.restoreGame(save);
      });
    });
    this.container.querySelectorAll('.del-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.id;
        this.deleteSave(id);
        this.initMenu();
      });
    });
    const clearBtn = this.container.querySelector('#btn-clear-all');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to clear all saved Sudoku games?')) {
          this.storage.clearGameState(this.key);
          this.initMenu();
        }
      });
    }
  }
  // GAME CREATION
  startNewGame(difficulty) {
    this.currentSaveId = 'save_' + Date.now();
    this.timer = 0;
    this.selectedCell = null;
    this.pencilMode = false;
    this.autoCheck = false;
    this.revealedCells = Array(81).fill(false);
    this.notes = Array.from({ length: 81 }, () => []);
    this.generatePuzzle(difficulty);
    this.renderGameBoard();
    this.startTimer();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keydown', this.handleKeyDown);
  }
  generatePuzzle(difficulty) {
    const board = Array(81).fill(0);
    for (let i = 0; i < 9; i += 3) {
      this.fill3x3Box(board, i, i);
    }
    this.solveSudoku(board);
    this.solution = [...board];
    this.grid = [...board];
    this.userGrid = Array(81).fill(0);
    const holes = difficulty === 1 ? 32 : difficulty === 2 ? 44 : 54;
    let removed = 0;
    while (removed < holes) {
      const idx = Math.floor(Math.random() * 81);
      if (this.grid[idx] !== 0) {
        this.grid[idx] = 0;
        removed++;
      }
    }
  }
  // BOARD
  renderGameBoard() {
    this.container.innerHTML = `
      <div class="sudoku-container">
        <div class="controls-bar">
          <button id="btn-back-menu">← Sudoku Menu</button>
          <button id="toggle-timer">⏱️ <span id="timer-display">${this.formatTime(this.timer)}</span></button>
          <button id="toggle-pencil" class="${this.pencilMode ? 'active' : ''}">✏️ Pencil: ${this.pencilMode ? 'ON' : 'OFF'}</button>
          <button id="toggle-autocheck" class="${this.autoCheck ? 'active' : ''}">🔍 Auto-Check: ${this.autoCheck ? 'ON' : 'OFF'}</button>
          <button id="btn-reveal">💡 Reveal Cell</button>
          <button id="btn-save-game" class="highlight-btn">💾 Save Game</button>
        </div>
        <div id="sudoku-grid" class="sudoku-grid"></div>
        <div class="numpad">
          ${[1,2,3,4,5,6,7,8,9].map(n => `<button class="num-btn" data-val="${n}">${n}</button>`).join('')}
          <button id="btn-erase" class="num-btn danger">Erase</button>
        </div>
        <div id="save-modal" class="modal hidden" style="position: fixed; inset: 0; background: rgba(0,0,0,0.7); display: flex; align-items: center; justify-content: center; z-index: 100;">
          <div class="modal-content" style="background: var(--card-bg, #1e293b); padding: 1.5rem; border-radius: 8px; max-width: 350px; width: 90%; text-align: center; border: 1px solid #334155;">
            <h3>Save Your Game</h3>
            <p style="color: #94a3b8; margin: 0.5rem 0;">Enter a name for this puzzle save:</p>
            <input type="text" id="save-name-input" placeholder="My Sudoku Puzzle" style="width: 100%; padding: 0.5rem; margin: 1rem 0; border-radius: 4px; border: 1px solid #334155; background: #0f172a; color: white;" />
            <div class="modal-actions" style="display: flex; gap: 0.5rem; justify-content: center;">
              <button id="modal-confirm-save" class="action-btn primary">Save</button>
              <button id="modal-cancel-save" class="action-btn danger">Cancel</button>
            </div>
          </div>
        </div>
      </div>
    `;
    this.buildGridUI();
    this.bindBoardEvents();
    this.updateNumpadState();
  }
  buildGridUI() {
    const gridEl = this.container.querySelector('#sudoku-grid');
    if (!gridEl) return;
    gridEl.innerHTML = '';
    for (let i = 0; i < 81; i++) {
      const isGiven = this.grid[i] !== 0;
      const isRevealed = this.revealedCells[i];
      const userVal = this.userGrid[i];
      const isSelected = this.selectedCell === i;
      const notesArr = this.notes[i];
      const cell = document.createElement('div');
      cell.className = 'sudoku-cell';
      cell.dataset.index = i;
      if (isGiven) cell.classList.add('given');
      if (isRevealed) cell.classList.add('revealed');
      if (isSelected) cell.classList.add('selected');
      //AUTO-CHECK
      if (!isGiven && !isRevealed && userVal !== 0 && this.autoCheck) {
        if (userVal === this.solution[i]) {
          cell.classList.add('correct-autocheck');
        } else {
          cell.classList.add('incorrect');
        }
      }
      if (isGiven) {
        cell.textContent = this.grid[i];
      } else if (isRevealed) {
        cell.textContent = this.solution[i];
      } else if (userVal !== 0) {
        cell.textContent = userVal;
      } else if (notesArr && notesArr.length > 0) {
        const notesGrid = document.createElement('div');
        notesGrid.className = 'pencil-notes';
        for (let num = 1; num <= 9; num++) {
          const noteSpan = document.createElement('span');
          noteSpan.textContent = notesArr.includes(num) ? num : '';
          notesGrid.appendChild(noteSpan);
        }
        cell.appendChild(notesGrid);
      }
      cell.onclick = () => {
        this.selectedCell = i;
        this.buildGridUI();
      };
      gridEl.appendChild(cell);
    }
  }
  bindBoardEvents() {
    this.container.querySelectorAll('.num-btn').forEach(btn => {
      btn.onclick = () => {
        const val = parseInt(btn.dataset.val, 10);
        if (val) this.inputNumber(val);
      };
    });
    const eraseBtn = this.container.querySelector('#btn-erase');
    if (eraseBtn) eraseBtn.onclick = () => this.inputNumber(0);
    const backBtn = this.container.querySelector('#btn-back-menu');
    if (backBtn) backBtn.onclick = () => this.initMenu();
    const pencilBtn = this.container.querySelector('#toggle-pencil');
    if (pencilBtn) {
      pencilBtn.onclick = () => {
        this.pencilMode = !this.pencilMode;
        this.renderGameBoard();
      };
    }
    const autoCheckBtn = this.container.querySelector('#toggle-autocheck');
    if (autoCheckBtn) {
      autoCheckBtn.onclick = () => {
        this.autoCheck = !this.autoCheck;
        this.renderGameBoard();
      };
    }
    const timerBtn = this.container.querySelector('#toggle-timer');
    if (timerBtn) {
      timerBtn.onclick = () => {
        this.hideTimer = !this.hideTimer;
        const display = this.container.querySelector('#timer-display');
        if (display) display.style.display = this.hideTimer ? 'none' : 'inline';
      };
    }
    const revealBtn = this.container.querySelector('#btn-reveal');
    if (revealBtn) {
      revealBtn.onclick = () => {
        if (this.selectedCell === null) {
          alert('Select a cell first!');
          return;
        }
        const idx = this.selectedCell;
        if (this.grid[idx] !== 0 || this.revealedCells[idx]) return;
        this.userGrid[idx] = this.solution[idx];
        this.revealedCells[idx] = true;
        this.notes[idx] = [];
        this.buildGridUI();
        this.updateNumpadState();
        this.checkCompletion();
      };
    }
    const saveGameBtn = this.container.querySelector('#btn-save-game');
    const modal = this.container.querySelector('#save-modal');
    const nameInput = this.container.querySelector('#save-name-input');
    const cancelSaveBtn = this.container.querySelector('#modal-cancel-save');
    const confirmSaveBtn = this.container.querySelector('#modal-confirm-save');
    if (saveGameBtn && modal && nameInput) {
      saveGameBtn.onclick = () => {
        nameInput.value = `Puzzle ${new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
        modal.classList.remove('hidden');
      };
      cancelSaveBtn.onclick = () => {
        modal.classList.add('hidden');
      };
      confirmSaveBtn.onclick = () => {
        const name = nameInput.value.trim() || 'Untitled Puzzle';
        if (!this.currentSaveId) {
          this.currentSaveId = 'save_' + Date.now();
        }
        this.saveNamedGame(name);
        modal.classList.add('hidden');
        alert('Game Saved! Return to Sudoku Menu to view saved puzzles.');
      };
    }
  }
  // TYPING (aka) INPUT
  handleKeyDown(e) {
    const modal = this.container.querySelector('#save-modal');
    if (modal && !modal.classList.contains('hidden')) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      if (this.selectedCell === null) {
        this.selectedCell = 0;
      } else {
        let row = Math.floor(this.selectedCell / 9);
        let col = this.selectedCell % 9;
        if (e.key === 'ArrowUp') row = (row - 1 + 9) % 9;
        if (e.key === 'ArrowDown') row = (row + 1) % 9;
        if (e.key === 'ArrowLeft') col = (col - 1 + 9) % 9;
        if (e.key === 'ArrowRight') col = (col + 1) % 9;
        this.selectedCell = row * 9 + col;
      }
      this.buildGridUI();
      return;
    }
    if (this.selectedCell === null) return;
    if (e.key >= '1' && e.key <= '9') {
      this.inputNumber(parseInt(e.key, 10));
    } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      this.inputNumber(0);
    }
  }
  inputNumber(num) {
    if (this.selectedCell === null) return;
    const idx = this.selectedCell;
    if (this.grid[idx] !== 0 || this.revealedCells[idx]) return;
    if (num === 0) {
      this.userGrid[idx] = 0;
      this.notes[idx] = [];
    } else if (this.pencilMode) {
      this.userGrid[idx] = 0;
      const currentNotes = this.notes[idx] || [];
      if (currentNotes.includes(num)) {
        this.notes[idx] = currentNotes.filter(n => n !== num);
      } else {
        this.notes[idx] = [...currentNotes, num].sort();
      }
    } else {
      this.userGrid[idx] = num;
      this.notes[idx] = [];
    }
    this.buildGridUI();
    this.updateNumpadState();
    this.checkCompletion();
  }
  updateNumpadState() {
    for (let num = 1; num <= 9; num++) {
      let count = 0;
      for (let i = 0; i < 81; i++) {
        if (this.grid[i] === num || this.userGrid[i] === num) {
          count++;
        }
      }
      const btn = this.container.querySelector(`.num-btn[data-val="${num}"]`);
      if (btn) {
        if (count >= 9) {
          btn.classList.add('completed');
          btn.disabled = true;
        } else {
          btn.classList.remove('completed');
          btn.disabled = false;
        }
      }
    }
  }
  // TIMER & STORAGE
  startTimer() {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      this.timer++;
      const timerEl = this.container.querySelector('#timer-display');
      if (timerEl) timerEl.textContent = this.formatTime(this.timer);
    }, 1000);
  }
  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }
  formatTime(totalSeconds) {
    const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const secs = String(totalSeconds % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }
  getSaves() {
    return this.storage.loadGameState(this.key) || [];
  }
  saveNamedGame(title) {
    const saves = this.getSaves();
    const existingIdx = saves.findIndex(s => s.id === this.currentSaveId);
    const saveData = {
      id: this.currentSaveId,
      title: title,
      date: new Date().toLocaleDateString(),
      grid: Array.from(this.grid),
      solution: Array.from(this.solution),
      userGrid: Array.from(this.userGrid),
      revealedCells: Array.from(this.revealedCells),
      notes: this.notes,
      timer: this.timer
    };
    if (existingIdx >= 0) {
      saves[existingIdx] = saveData;
    } else {
      saves.unshift(saveData);
    }
    this.storage.saveGameState(this.key, saves);
  }
  deleteSave(saveId) {
    const saves = this.getSaves().filter(s => s.id !== saveId);
    this.storage.saveGameState(this.key, saves);
  }
  restoreGame(save) {
    this.currentSaveId = save.id;
    this.grid = save.grid;
    this.solution = save.solution;
    this.userGrid = save.userGrid;
    this.revealedCells = save.revealedCells || Array(81).fill(false);
    this.notes = save.notes || Array.from({ length: 81 }, () => []);
    this.timer = save.timer || 0;
    this.renderGameBoard();
    this.startTimer();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keydown', this.handleKeyDown);
  }
  checkCompletion() {
    let filledCount = 0;
    for (let i = 0; i < 81; i++) {
      if (this.grid[i] !== 0 || this.userGrid[i] !== 0) filledCount++;
    }
    if (filledCount === 81) {
      let isCorrect = true;
      for (let i = 0; i < 81; i++) {
        const val = this.grid[i] || this.userGrid[i];
        if (val !== this.solution[i]) {
          isCorrect = false;
          break;
        }
      }
      if (isCorrect) {
        this.stopTimer();
        setTimeout(() => {
          alert(`🎉 Congratulations! Puzzle solved in ${this.formatTime(this.timer)}!`);
          if (this.currentSaveId) this.deleteSave(this.currentSaveId);
        }, 100);
      } else if (!this.autoCheck) {
        alert('Board is full, but there are mistakes!');
      }
    }
  }
  // PUZZLE GENERATOR HINTS
  fill3x3Box(board, row, col) {
    const nums = this.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    let idx = 0;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        board[(row + r) * 9 + (col + c)] = nums[idx++];
      }
    }
  }
  shuffle(arr) {
    const array = [...arr];
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }
  solveSudoku(board) {
    for (let i = 0; i < 81; i++) {
      if (board[i] === 0) {
        const row = Math.floor(i / 9);
        const col = i % 9;
        const nums = this.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const num of nums) {
          if (this.isValidPlacement(board, row, col, num)) {
            board[i] = num;
            if (this.solveSudoku(board)) return true;
            board[i] = 0;
          }
        }
        return false;
      }
    }
    return true;
  }
  isValidPlacement(board, row, col, num) {
    for (let i = 0; i < 9; i++) {
      if (board[row * 9 + i] === num) return false;
      if (board[i * 9 + col] === num) return false;
      const boxRow = 3 * Math.floor(row / 3) + Math.floor(i / 3);
      const boxCol = 3 * Math.floor(col / 3) + (i % 3);
      if (board[boxRow * 9 + boxCol] === num) return false;
    }
    return true;
  }
  escapeHtml(str) {
    return str.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m]));
  }
}