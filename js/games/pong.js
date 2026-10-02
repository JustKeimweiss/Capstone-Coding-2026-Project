export default class PongGame {
  constructor(container, storage) {
    this.container = container;
    this.storage = storage;
    this.canvas = null;
    this.ctx = null;
    this.animationFrameId = null;
    // Board Dimensions
    this.width = 700;
    this.height = 400;
    // Settings
    this.gameMode = 'pvc'; // 'pvh' (Human vs Human) or 'pvc' (Human vs AI)
    this.aiLevel = 2;      // 1: Easy, 2: Medium, 3: Hard
    this.winningScore = 5;
    this.keysPressed = {};
    // Game Objects
    this.paddleWidth = 12;
    this.paddleHeight = 80;
    this.paddleSpeed = 7;
    this.player1 = { x: 20, y: 160, score: 0 };
    this.player2 = { x: 668, y: 160, score: 0 };
    this.ball = {
      x: 350,
      y: 200,
      radius: 7,
      vx: 5,
      vy: 3,
      speed: 6,
      maxSpeed: 14
    };
    this.isPaused = false;
    this.gameOver = false;
    this.winner = null;
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.gameLoop = this.gameLoop.bind(this);
  }
  //STOPPING
  destroy() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
  }
  // BOARD & MENU
  initMenu() {
    this.destroy();
    this.container.innerHTML = `
      <div class="pong-menu">
        <h2>Pong</h2>
        <p style="color: #94a3b8; text-align: center; margin-bottom: 1.5rem;">Control a paddle to bounce a ball past your opponent's paddle while defending your own goal line to score points.</p>  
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
          <div class="controls-guide">
            <p><strong>P1 Controls:</strong> ↑ (Up) / ↓ (Down)</p>
            <p id="p2-controls-label"><strong>P2 Controls:</strong> ${this.gameMode === 'pvh' ? 'W (Up) / S (Down)' : 'Computer Managed'}</p>
          </div>
          <button id="pong-start-btn" class="action-btn primary lg">Start Game</button>
        </div>
      </div>
    `;
    this.bindMenuEvents();
  }
  bindMenuEvents() {
    const modeBtns = this.container.querySelectorAll('.mode-btn');
    const diffGroup = this.container.querySelector('.ai-difficulty-group');
    const diffBtns = this.container.querySelectorAll('.diff-btn');
    const p2Guide = this.container.querySelector('#p2-controls-label');
    modeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        modeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.gameMode = btn.dataset.mode;
        if (this.gameMode === 'pvc') {
          diffGroup.classList.remove('hidden');
          p2Guide.innerHTML = '<strong>P2 Controls:</strong> Computer Managed';
        } else {
          diffGroup.classList.add('hidden');
          p2Guide.innerHTML = '<strong>P2 Controls:</strong> W (Up) / S (Down)';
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
    this.container.querySelector('#pong-start-btn').addEventListener('click', () => {
      this.startNewGame();
    });
  }
  startNewGame() {
    this.destroy();
    this.player1.score = 0;
    this.player2.score = 0;
    this.player1.y = (this.height - this.paddleHeight) / 2;
    this.player2.y = (this.height - this.paddleHeight) / 2;
    this.gameOver = false;
    this.winner = null;
    this.renderCanvasView();
    this.resetBall(1);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.animationFrameId = requestAnimationFrame(this.gameLoop);
  }
  renderCanvasView() {
    this.container.innerHTML = `
      <div class="pong-game-container">
        <div class="pong-header">
          <div class="pong-score p1">
            <span class="p-name">Player 1</span>
            <span class="p-score" id="score-p1">0</span>
          </div>
          <div class="pong-score p2">
            <span class="p-name">${this.gameMode === 'pvc' ? `Computer (Lvl ${this.aiLevel})` : 'Player 2'}</span>
            <span class="p-score" id="score-p2">0</span>
          </div>
        </div>
        <div class="pong-canvas-wrapper">
          <canvas id="pong-canvas" width="${this.width}" height="${this.height}"></canvas>
          <div id="pong-overlay" class="pong-overlay hidden">
            <h2 id="overlay-title">Game Over</h2>
            <p id="overlay-subtitle"></p>
            <div class="overlay-buttons">
              <button id="pong-restart-btn" class="action-btn primary">Restart</button>
              <button id="pong-menu-btn" class="action-btn secondary">Menu</button>
            </div>
          </div>
        </div>
        <div class="pong-controls">
          <button id="pong-reset-btn" class="action-btn sm">Restart Game</button>
          <button id="pong-exit-btn" class="action-btn sm secondary">Menu</button>
        </div>
      </div>
    `;
    this.canvas = this.container.querySelector('#pong-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.container.querySelector('#pong-reset-btn').addEventListener('click', () => this.startNewGame());
    this.container.querySelector('#pong-exit-btn').addEventListener('click', () => this.initMenu());
    this.container.querySelector('#pong-restart-btn').addEventListener('click', () => this.startNewGame());
    this.container.querySelector('#pong-menu-btn').addEventListener('click', () => this.initMenu());
  }
  // INPUT
  handleKeyDown(e) {
    if (['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      e.preventDefault();
      this.keysPressed[e.code] = true;
    }
  }
  handleKeyUp(e) {
    if (['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
      this.keysPressed[e.code] = false;
    }
  }
  // GAME PHYSICS/RULES
  gameLoop() {
    if (!this.gameOver) {
      this.updatePlayerMovement();
      if (this.gameMode === 'pvc') {
        this.updateAiMovement();
      }
      this.updateBall();
    }
    this.draw();
    this.animationFrameId = requestAnimationFrame(this.gameLoop);
  }
  updatePlayerMovement() {
    // Player 1 (Up / Down)
    if (this.keysPressed['ArrowUp']) {
      this.player1.y = Math.max(0, this.player1.y - this.paddleSpeed);
    }
    if (this.keysPressed['ArrowDown']) {
      this.player1.y = Math.min(this.height - this.paddleHeight, this.player1.y + this.paddleSpeed);
    }
    // Player 2 (W / S) - only if Human vs Human
    if (this.gameMode === 'pvh') {
      if (this.keysPressed['KeyW']) {
        this.player2.y = Math.max(0, this.player2.y - this.paddleSpeed);
      }
      if (this.keysPressed['KeyS']) {
        this.player2.y = Math.min(this.height - this.paddleHeight, this.player2.y + this.paddleSpeed);
      }
    }
  }
  // AI Movement with levels
  updateAiMovement() {
    const paddleCenter = this.player2.y + this.paddleHeight / 2;
    if (this.aiLevel === 1) {
      // LEVEL 1: Slow speed, only reacts when ball moves towards it
      if (this.ball.vx > 0) {
        const speed = 3.5;
        if (paddleCenter < this.ball.y - 15) {
          this.player2.y = Math.min(this.height - this.paddleHeight, this.player2.y + speed);
        } else if (paddleCenter > this.ball.y + 15) {
          this.player2.y = Math.max(0, this.player2.y - speed);
        }
      }
    } else if (this.aiLevel === 2) {
      // LEVEL 2: Medium speed, directly tracks ball position
      const speed = 5.5;
      if (paddleCenter < this.ball.y - 10) {
        this.player2.y = Math.min(this.height - this.paddleHeight, this.player2.y + speed);
      } else if (paddleCenter > this.ball.y + 10) {
        this.player2.y = Math.max(0, this.player2.y - speed);
      }
    } else if (this.aiLevel === 3) {
      // LEVEL 3: Predictive AI (Calculates bounce trajectories)
      const targetY = this.predictBallY();
      const speed = 6.8;
      if (paddleCenter < targetY - 6) {
        this.player2.y = Math.min(this.height - this.paddleHeight, this.player2.y + speed);
      } else if (paddleCenter > targetY + 6) {
        this.player2.y = Math.max(0, this.player2.y - speed);
      }
    }
  }
  predictBallY() {
    if (this.ball.vx <= 0) return this.height / 2; // Return to center when ball moves away
    let tempX = this.ball.x;
    let tempY = this.ball.y;
    let tempVx = this.ball.vx;
    let tempVy = this.ball.vy;
    while (tempX < this.player2.x) {
      tempX += tempVx;
      tempY += tempVy;
      if (tempY - this.ball.radius <= 0 || tempY + this.ball.radius >= this.height) {
        tempVy = -tempVy;
      }
    }
    return tempY;
  }
  updateBall() {
    this.ball.x += this.ball.vx;
    this.ball.y += this.ball.vy;
    if (this.ball.y - this.ball.radius <= 0) {
      this.ball.y = this.ball.radius;
      this.ball.vy = -this.ball.vy;
    } else if (this.ball.y + this.ball.radius >= this.height) {
      this.ball.y = this.height - this.ball.radius;
      this.ball.vy = -this.ball.vy;
    }
    // Paddles
    // Player 1 Paddle (Left)
    if (
      this.ball.x - this.ball.radius <= this.player1.x + this.paddleWidth &&
      this.ball.x + this.ball.radius >= this.player1.x &&
      this.ball.y >= this.player1.y &&
      this.ball.y <= this.player1.y + this.paddleHeight
    ) {
      this.handlePaddleBounce(this.player1, 1);
    }
    // Player 2 Paddle (Right)
    if (
      this.ball.x + this.ball.radius >= this.player2.x &&
      this.ball.x - this.ball.radius <= this.player2.x + this.paddleWidth &&
      this.ball.y >= this.player2.y &&
      this.ball.y <= this.player2.y + this.paddleHeight
    ) {
      this.handlePaddleBounce(this.player2, -1);
    }
    // Scoring
    if (this.ball.x - this.ball.radius < 0) {
      this.player2.score++;
      this.updateScoreUI();
      if (this.player2.score >= this.winningScore) {
        this.endGame(this.gameMode === 'pvc' ? 'Computer' : 'Player 2');
      } else {
        this.resetBall(-1);
      }
    } else if (this.ball.x + this.ball.radius > this.width) {
      this.player1.score++;
      this.updateScoreUI();
      if (this.player1.score >= this.winningScore) {
        this.endGame('Player 1');
      } else {
        this.resetBall(1);
      }
    }
  }
  handlePaddleBounce(paddle, direction) {
    const hitY = this.ball.y - (paddle.y + this.paddleHeight / 2);
    const normalizedHit = hitY / (this.paddleHeight / 2);
    // Bounce angle
    const maxAngle = Math.PI / 4;
    const bounceAngle = normalizedHit * maxAngle;
    this.ball.speed = Math.min(this.ball.speed + 0.4, this.ball.maxSpeed);
    this.ball.vx = direction * this.ball.speed * Math.cos(bounceAngle);
    this.ball.vy = this.ball.speed * Math.sin(bounceAngle);
    if (direction === 1) {
      this.ball.x = paddle.x + this.paddleWidth + this.ball.radius;
    } else {
      this.ball.x = paddle.x - this.ball.radius;
    }
  }
  resetBall(direction) {
    this.ball.speed = 6;
    this.ball.x = this.width / 2;
    this.ball.y = this.height / 2;
    const angle = (Math.random() * Math.PI) / 4 - Math.PI / 8;
    this.ball.vx = direction * this.ball.speed * Math.cos(angle);
    this.ball.vy = this.ball.speed * Math.sin(angle);
  }
  updateScoreUI() {
    const s1 = this.container.querySelector('#score-p1');
    const s2 = this.container.querySelector('#score-p2');
    if (s1) s1.textContent = this.player1.score;
    if (s2) s2.textContent = this.player2.score;
  }
  endGame(winnerName) {
    this.gameOver = true;
    this.winner = winnerName;
    const overlay = this.container.querySelector('#pong-overlay');
    const title = this.container.querySelector('#overlay-title');
    const subtitle = this.container.querySelector('#overlay-subtitle');
    if (overlay) {
      title.textContent = `🎉 ${winnerName} Wins!`;
      subtitle.textContent = `Final Score: ${this.player1.score} - ${this.player2.score}`;
      overlay.classList.remove('hidden');
    }
  }
  // Drawing
  draw() {
    if (!this.ctx) return;
    // Clear Screen
    this.ctx.fillStyle = '#0f172a';
    this.ctx.fillRect(0, 0, this.width, this.height);
    // Draw Net
    this.ctx.strokeStyle = '#334155';
    this.ctx.lineWidth = 3;
    this.ctx.setLineDash([10, 10]);
    this.ctx.beginPath();
    this.ctx.moveTo(this.width / 2, 0);
    this.ctx.lineTo(this.width / 2, this.height);
    this.ctx.stroke();
    this.ctx.setLineDash([]);
    // Draw P1 Paddle (Blue)
    this.ctx.fillStyle = '#38bdf8';
    this.ctx.fillRect(this.player1.x, this.player1.y, this.paddleWidth, this.paddleHeight);
    // Draw P2 Paddle (Red)
    this.ctx.fillStyle = '#f43f5e';
    this.ctx.fillRect(this.player2.x, this.player2.y, this.paddleWidth, this.paddleHeight);
    // Draw Ball
    this.ctx.fillStyle = '#f8fafc';
    this.ctx.beginPath();
    this.ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
    this.ctx.fill();
  }
}