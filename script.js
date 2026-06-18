// Game configuration
const LEVELS = {
    beginner: { rows: 9, cols: 9, mines: 10 },
    intermediate: { rows: 16, cols: 16, mines: 40 },
    expert: { rows: 16, cols: 30, mines: 99 }
};

// State
let gameState = {
    level: 'beginner',
    rows: LEVELS.beginner.rows,
    cols: LEVELS.beginner.cols,
    totalMines: LEVELS.beginner.mines,
    board: [], // 2D array of cells
    minesPlaced: false,
    gameOver: false,
    flagsPlaced: 0,
    cellsRevealed: 0,
    timerInterval: null,
    timeElapsed: 0,
    isFirstClick: true
};

// DOM Elements
const boardEl = document.getElementById('board');
const difficultySelect = document.getElementById('difficulty');
const customControls = document.getElementById('custom-controls');
const newGameBtn = document.getElementById('new-game-btn');
const flagsCountEl = document.getElementById('flags-count');
const timerEl = document.getElementById('timer');
const statusFaceEl = document.getElementById('status-face');
const themeToggleBtn = document.getElementById('theme-toggle');
const modal = document.getElementById('game-over-modal');
const modalTitle = document.getElementById('modal-title');
const modalMessage = document.getElementById('modal-message');
const modalCloseBtn = document.getElementById('modal-close-btn');
const scoreInputDiv = document.getElementById('score-input');
const playerNameInput = document.getElementById('player-name');
const tabBtns = document.querySelectorAll('.tab-btn');
const leaderboardList = document.getElementById('leaderboard-list');

// Icons
const MINE_ICON = '💣';
const FLAG_ICON = '🚩';
const FACE_SMILE = '🙂';
const FACE_SURPRISE = '😮';
const FACE_DEAD = '😵';
const FACE_WIN = '😎';

// Init
function init() {
    setupEventListeners();
    loadTheme();
    renderLeaderboard('beginner');
    startNewGame();
}

function setupEventListeners() {
    difficultySelect.addEventListener('change', handleDifficultyChange);
    newGameBtn.addEventListener('click', startNewGame);
    statusFaceEl.addEventListener('click', startNewGame);
    
    // Theme toggle
    themeToggleBtn.addEventListener('click', toggleTheme);
    
    // Board interactions
    boardEl.addEventListener('mousedown', handleBoardMouseDown);
    boardEl.addEventListener('mouseup', handleBoardMouseUp);
    boardEl.addEventListener('contextmenu', (e) => e.preventDefault()); // Prevent default context menu
    
    // Modal
    modalCloseBtn.addEventListener('click', () => {
        saveHighScore();
        modal.classList.add('hidden');
        startNewGame();
    });
    
    // Leaderboard tabs
    tabBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            tabBtns.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            renderLeaderboard(e.target.dataset.tab);
        });
    });
}

function handleDifficultyChange(e) {
    const level = e.target.value;
    if (level === 'custom') {
        customControls.classList.remove('hidden');
    } else {
        customControls.classList.add('hidden');
    }
}

function startNewGame() {
    // Reset state
    clearInterval(gameState.timerInterval);
    gameState.timerInterval = null;
    gameState.timeElapsed = 0;
    timerEl.textContent = '000';
    gameState.gameOver = false;
    gameState.minesPlaced = false;
    gameState.flagsPlaced = 0;
    gameState.cellsRevealed = 0;
    gameState.isFirstClick = true;
    statusFaceEl.textContent = FACE_SMILE;
    modal.classList.add('hidden');
    scoreInputDiv.classList.add('hidden');
    
    // Set config
    gameState.level = difficultySelect.value;
    if (gameState.level === 'custom') {
        gameState.rows = Math.max(5, Math.min(50, parseInt(document.getElementById('custom-rows').value) || 10));
        gameState.cols = Math.max(5, Math.min(50, parseInt(document.getElementById('custom-cols').value) || 10));
        const maxMines = Math.floor(gameState.rows * gameState.cols * 0.8); // Max 80% filled
        gameState.totalMines = Math.max(1, Math.min(maxMines, parseInt(document.getElementById('custom-mines').value) || 15));
    } else {
        gameState.rows = LEVELS[gameState.level].rows;
        gameState.cols = LEVELS[gameState.level].cols;
        gameState.totalMines = LEVELS[gameState.level].mines;
    }
    
    updateFlagsDisplay();
    
    // Generate board
    createBoard();
}

function createBoard() {
    boardEl.innerHTML = '';
    
    // Adjust cell size based on board dimensions to fit screen better
    let cellSize = 30;
    if (gameState.cols > 20) cellSize = 24;
    if (gameState.cols > 30) cellSize = 20;
    document.documentElement.style.setProperty('--cell-size', `${cellSize}px`);
    
    boardEl.style.gridTemplateColumns = `repeat(${gameState.cols}, 1fr)`;
    
    gameState.board = [];
    
    for (let r = 0; r < gameState.rows; r++) {
        const row = [];
        for (let c = 0; c < gameState.cols; c++) {
            const cellState = {
                r, c,
                isMine: false,
                isRevealed: false,
                isFlagged: false,
                neighborMines: 0,
                element: null
            };
            
            const cellEl = document.createElement('div');
            cellEl.classList.add('cell');
            cellEl.dataset.r = r;
            cellEl.dataset.c = c;
            
            // Mouse events handled by event delegation on boardEl
            
            cellState.element = cellEl;
            row.push(cellState);
            boardEl.appendChild(cellEl);
        }
        gameState.board.push(row);
    }
}

function placeMines(firstClickR, firstClickC) {
    let minesToPlace = gameState.totalMines;
    
    while (minesToPlace > 0) {
        const r = Math.floor(Math.random() * gameState.rows);
        const c = Math.floor(Math.random() * gameState.cols);
        
        // Don't place mine on first clicked cell or its immediate neighbors to ensure a good start area
        const isProtected = Math.abs(r - firstClickR) <= 1 && Math.abs(c - firstClickC) <= 1;
        
        if (!gameState.board[r][c].isMine && !isProtected) {
            gameState.board[r][c].isMine = true;
            minesToPlace--;
        }
    }
    
    // Calculate numbers
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            if (!gameState.board[r][c].isMine) {
                gameState.board[r][c].neighborMines = countNeighborMines(r, c);
            }
        }
    }
    
    gameState.minesPlaced = true;
}

function countNeighborMines(r, c) {
    let count = 0;
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < gameState.rows && nc >= 0 && nc < gameState.cols) {
                if (gameState.board[nr][nc].isMine) count++;
            }
        }
    }
    return count;
}

function handleBoardMouseDown(e) {
    if (gameState.gameOver) return;
    
    const cellEl = e.target.closest('.cell');
    if (!cellEl) return;
    
    if (e.button === 0 && !cellEl.classList.contains('revealed') && !cellEl.textContent) {
        statusFaceEl.textContent = FACE_SURPRISE;
    }
}

function handleBoardMouseUp(e) {
    if (gameState.gameOver) return;
    statusFaceEl.textContent = FACE_SMILE;
    
    const cellEl = e.target.closest('.cell');
    if (!cellEl) return;
    
    const r = parseInt(cellEl.dataset.r);
    const c = parseInt(cellEl.dataset.c);
    const cell = gameState.board[r][c];
    
    if (e.button === 0) { // Left click
        if (cell.isFlagged) return;
        
        if (gameState.isFirstClick) {
            startTimer();
            placeMines(r, c);
            gameState.isFirstClick = false;
        }
        
        revealCell(r, c);
        
    } else if (e.button === 2) { // Right click
        toggleFlag(r, c);
    }
}

function revealCell(r, c) {
    const cell = gameState.board[r][c];
    
    if (cell.isRevealed || cell.isFlagged || gameState.gameOver) return;
    
    cell.isRevealed = true;
    cell.element.classList.add('revealed');
    gameState.cellsRevealed++;
    
    if (cell.isMine) {
        handleLoss(cell);
        return;
    }
    
    if (cell.neighborMines > 0) {
        cell.element.textContent = cell.neighborMines;
        cell.element.dataset.num = cell.neighborMines;
    } else {
        // Flood fill empty cells
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < gameState.rows && nc >= 0 && nc < gameState.cols) {
                    revealCell(nr, nc);
                }
            }
        }
    }
    
    checkWinCondition();
}

function toggleFlag(r, c) {
    const cell = gameState.board[r][c];
    
    if (cell.isRevealed) return;
    
    if (!cell.isFlagged) {
        if (gameState.flagsPlaced >= gameState.totalMines) return;
        cell.isFlagged = true;
        cell.element.textContent = FLAG_ICON;
        gameState.flagsPlaced++;
    } else {
        cell.isFlagged = false;
        cell.element.textContent = '';
        gameState.flagsPlaced--;
    }
    
    updateFlagsDisplay();
}

function updateFlagsDisplay() {
    const remaining = gameState.totalMines - gameState.flagsPlaced;
    flagsCountEl.textContent = String(remaining).padStart(2, '0');
}

function startTimer() {
    gameState.timerInterval = setInterval(() => {
        gameState.timeElapsed++;
        timerEl.textContent = String(Math.min(999, gameState.timeElapsed)).padStart(3, '0');
    }, 1000);
}

function stopTimer() {
    clearInterval(gameState.timerInterval);
}

function handleLoss(explodedCell) {
    gameState.gameOver = true;
    stopTimer();
    statusFaceEl.textContent = FACE_DEAD;
    explodedCell.element.classList.add('exploded');
    
    // Reveal all mines and incorrect flags
    for (let r = 0; r < gameState.rows; r++) {
        for (let c = 0; c < gameState.cols; c++) {
            const cell = gameState.board[r][c];
            if (cell.isMine && !cell.isFlagged) {
                cell.element.classList.add('revealed', 'mine');
                cell.element.textContent = MINE_ICON;
            } else if (!cell.isMine && cell.isFlagged) {
                // Incorrect flag
                cell.element.classList.add('revealed');
                cell.element.textContent = '❌';
            }
        }
    }
    
    showModal('Game Over!', 'You hit a mine.', false);
}

function checkWinCondition() {
    const totalCells = gameState.rows * gameState.cols;
    if (gameState.cellsRevealed === totalCells - gameState.totalMines) {
        gameState.gameOver = true;
        stopTimer();
        statusFaceEl.textContent = FACE_WIN;
        
        // Flag remaining mines
        gameState.flagsPlaced = gameState.totalMines;
        updateFlagsDisplay();
        for (let r = 0; r < gameState.rows; r++) {
            for (let c = 0; c < gameState.cols; c++) {
                const cell = gameState.board[r][c];
                if (cell.isMine && !cell.isFlagged) {
                    cell.isFlagged = true;
                    cell.element.textContent = FLAG_ICON;
                }
            }
        }
        
        const isHighScore = checkHighScore(gameState.level, gameState.timeElapsed);
        showModal('You Win!', `Time: ${gameState.timeElapsed}s`, isHighScore);
    }
}

function showModal(title, message, isHighScore) {
    setTimeout(() => {
        modalTitle.textContent = title;
        modalMessage.textContent = message;
        
        if (isHighScore && gameState.level !== 'custom') {
            scoreInputDiv.classList.remove('hidden');
            playerNameInput.value = '';
            playerNameInput.focus();
        } else {
            scoreInputDiv.classList.add('hidden');
        }
        
        modal.classList.remove('hidden');
    }, 500); // Small delay to let user see final board
}

// --- Leaderboard Logic ---

function getLeaderboard(level) {
    const scores = localStorage.getItem(`minesweeper_${level}`);
    return scores ? JSON.parse(scores) : [];
}

function checkHighScore(level, time) {
    if (level === 'custom') return false;
    
    const scores = getLeaderboard(level);
    if (scores.length < 5) return true; // Top 5
    return time < scores[scores.length - 1].time;
}

function saveHighScore() {
    if (gameState.level === 'custom' || scoreInputDiv.classList.contains('hidden')) return;
    
    const name = playerNameInput.value.trim() || 'Anonymous';
    const scores = getLeaderboard(gameState.level);
    
    scores.push({ name, time: gameState.timeElapsed, date: new Date().toLocaleDateString() });
    scores.sort((a, b) => a.time - b.time);
    
    const topScores = scores.slice(0, 5);
    localStorage.setItem(`minesweeper_${gameState.level}`, JSON.stringify(topScores));
    
    // Update UI if the active tab matches
    const activeTab = document.querySelector('.tab-btn.active').dataset.tab;
    if (activeTab === gameState.level) {
        renderLeaderboard(gameState.level);
    }
}

function renderLeaderboard(level) {
    const scores = getLeaderboard(level);
    leaderboardList.innerHTML = '';
    
    if (scores.length === 0) {
        leaderboardList.innerHTML = '<p style="padding: 1rem; color: var(--text-secondary); text-align: center;">No records yet. Be the first!</p>';
        return;
    }
    
    scores.forEach((score, index) => {
        const item = document.createElement('div');
        item.classList.add('leaderboard-item');
        item.innerHTML = `
            <div>
                <span class="rank">#${index + 1}</span>
                <span class="name">${score.name}</span>
            </div>
            <div>
                <span class="time">${score.time}s</span>
                <span class="date" style="font-size: 0.8em; color: var(--text-secondary); margin-left: 10px;">${score.date}</span>
            </div>
        `;
        leaderboardList.appendChild(item);
    });
}

// --- Theme Logic ---

function toggleTheme() {
    const body = document.documentElement;
    const isDark = body.getAttribute('data-theme') === 'dark';
    
    if (isDark) {
        body.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
        document.getElementById('moon-icon').style.display = 'block';
        document.getElementById('sun-icon').style.display = 'none';
    } else {
        body.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
        document.getElementById('moon-icon').style.display = 'none';
        document.getElementById('sun-icon').style.display = 'block';
    }
}

function loadTheme() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        document.documentElement.setAttribute('data-theme', 'dark');
        document.getElementById('moon-icon').style.display = 'none';
        document.getElementById('sun-icon').style.display = 'block';
    }
}

// Start app
init();
