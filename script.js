// --- Neo-Grid Tic-Tac-Toe Game Logic ---

// Game State Storage Keys
const LOCAL_STORAGE_SCORES = 'neogrid_xo_scores';
const LOCAL_STORAGE_THEME = 'neogrid_xo_theme';
const LOCAL_STORAGE_MODE = 'neogrid_xo_mode';

// Game Core States
let boardState = Array(81).fill('');
let currentPlayer = 'X'; // X starts the first round
let gameActive = true;
let soundEnabled = true;
let gameMode = 'pvp'; // 'pvp' (Player vs Player) or 'pve' (Player vs Bot)

// Partitioned Scores Structure for Local PvP and AI Bot Modes
let scores = {
    pvp: { X: 0, O: 0, draw: 0 },
    pve: { X: 0, O: 0, draw: 0 }
};

// Winning condition: 5 in a row
const WIN_LENGTH = 5;

// --- DOM Cache References ---
const boardEl = document.getElementById('board');
let cellEls; // Populated dynamically during board generation
const statusPanel = document.getElementById('status-panel');
const statusText = document.getElementById('status-text');

const scoreXEl = document.getElementById('score-x');
const scoreOEl = document.getElementById('score-o');
const scoreDrawEl = document.getElementById('score-draw');

const scoreCardX = document.getElementById('score-card-x');
const scoreCardO = document.getElementById('score-card-o');
const scoreLabelO = scoreCardO.querySelector('.score-label');

const btnPvP = document.getElementById('btn-pvp');
const btnPvE = document.getElementById('btn-pve');

const btnRestart = document.getElementById('btn-restart');
const btnResetScore = document.getElementById('btn-reset-score');
const btnSound = document.getElementById('btn-sound');
const soundOnIcon = btnSound.querySelector('.sound-on-icon');
const soundOffIcon = btnSound.querySelector('.sound-off-icon');

const themeToggle = document.getElementById('theme-toggle');
const winningLineSvg = document.getElementById('winning-line-svg');
const winningLine = document.getElementById('winning-line');

// --- Turn Timer Configuration ---
const TURN_TIME_LIMIT = 15; // 15 seconds per turn
let timeRemaining = TURN_TIME_LIMIT;
let timerInterval = null;

const timerDisplay = document.getElementById('timer-display');
const timerBar = document.getElementById('timer-bar');

// --- Web Audio API Synthesized Audio Engine ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
    if (!soundEnabled) return;

    // Browser audio policy auto-unlock
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    const now = audioCtx.currentTime;

    if (type === 'click-x') {
        // High crisp cyberpunk click for player X
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now); // A4
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.08); // A5
        gainNode.gain.setValueAtTime(0.12, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.12);
    } 
    else if (type === 'click-o') {
        // Warm round popping sound for player O
        osc.type = 'sine';
        osc.frequency.setValueAtTime(330, now); // E4
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.08); // E5
        gainNode.gain.setValueAtTime(0.15, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
    } 
    else if (type === 'win') {
        // Neon-arcade synth arpeggio success melody
        const arpeggio = [523.25, 659.25, 783.99, 1046.5]; // C5 -> E5 -> G5 -> C6
        arpeggio.forEach((frequency, index) => {
            const toneOsc = audioCtx.createOscillator();
            const toneGain = audioCtx.createGain();
            toneOsc.connect(toneGain);
            toneGain.connect(audioCtx.destination);

            toneOsc.type = 'sine';
            toneOsc.frequency.setValueAtTime(frequency, now + index * 0.07);
            toneGain.gain.setValueAtTime(0.1, now + index * 0.07);
            toneGain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.07 + 0.25);
            
            toneOsc.start(now + index * 0.07);
            toneOsc.stop(now + index * 0.07 + 0.28);
        });
    } 
    else if (type === 'draw') {
        // Double-beep retro synth "draw"
        osc.type = 'square';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.setValueAtTime(220, now + 0.1);
        gainNode.gain.setValueAtTime(0.06, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
    } 
    else if (type === 'reset') {
        // Quick sweeping uplift reset effect
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.2);
        gainNode.gain.setValueAtTime(0.08, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.22);
    }
    else if (type === 'warning') {
        // Sharp rapid cyberpunk alert beep
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(600, now);
        gainNode.gain.setValueAtTime(0.04, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
    }
    else if (type === 'timeout') {
        // Low sci-fi buzzer sweep
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.linearRampToValueAtTime(80, now + 0.45);
        gainNode.gain.setValueAtTime(0.12, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.start(now);
        osc.stop(now + 0.45);
    }
}

// Unlock audio context on user interaction gesture
function unlockAudioContext() {
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}
document.addEventListener('click', unlockAudioContext, { once: true });
document.addEventListener('touchstart', unlockAudioContext, { once: true });

// --- Load / Save Local Storage Persisted State ---
function initScores() {
    const savedScores = localStorage.getItem(LOCAL_STORAGE_SCORES);
    if (savedScores) {
        try {
            const parsed = JSON.parse(savedScores);
            // Dynamic Migration from older structure if necessary
            if (parsed.pvp && parsed.pve) {
                scores = parsed;
            } else {
                scores.pvp.X = parsed.X || 0;
                scores.pvp.O = parsed.O || 0;
                scores.pvp.draw = parsed.draw || 0;
            }
        } catch (e) {
            console.error('Failed to parse saved scores, using defaults', e);
        }
    }
    updateScoreUI();
}

function saveScores() {
    localStorage.setItem(LOCAL_STORAGE_SCORES, JSON.stringify(scores));
}

function updateScoreUI() {
    const activeScores = scores[gameMode];
    scoreXEl.textContent = activeScores.X;
    scoreOEl.textContent = activeScores.O;
    scoreDrawEl.textContent = activeScores.draw;
}

// --- Game Board Dynamic Generation ---
function buildBoard() {
    boardEl.innerHTML = '';
    for (let i = 0; i < 81; i++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.setAttribute('data-index', i);
        boardEl.appendChild(cell);
    }
    cellEls = boardEl.querySelectorAll('.cell');
}

// --- Game Mode Initialization and Labels ---
function initMode() {
    buildBoard();
    const savedMode = localStorage.getItem(LOCAL_STORAGE_MODE);
    if (savedMode === 'pve') {
        gameMode = 'pve';
        btnPvP.classList.remove('active');
        btnPvE.classList.add('active');
    } else {
        gameMode = 'pvp';
        btnPvP.classList.add('active');
        btnPvE.classList.remove('active');
    }
    updateScoreboardLabels();
}

function updateScoreboardLabels() {
    if (gameMode === 'pve') {
        scoreLabelO.textContent = 'AI BOT';
    } else {
        scoreLabelO.textContent = 'PLAYER O';
    }
}

// --- Theme Management ---
function initTheme() {
    const savedTheme = localStorage.getItem(LOCAL_STORAGE_THEME);
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
    }
}

themeToggle.addEventListener('click', () => {
    playSound('reset');
    if (document.body.classList.contains('dark-theme')) {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        localStorage.setItem(LOCAL_STORAGE_THEME, 'light');
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        localStorage.setItem(LOCAL_STORAGE_THEME, 'dark');
    }
});

// Sound Toggle Handler
btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    if (soundEnabled) {
        soundOnIcon.style.display = 'block';
        soundOffIcon.style.display = 'none';
        playSound('reset');
    } else {
        soundOnIcon.style.display = 'none';
        soundOffIcon.style.display = 'block';
    }
});

// --- Turn Timer Management Logic ---
function startTurnTimer() {
    clearInterval(timerInterval);
    timeRemaining = TURN_TIME_LIMIT;
    updateTimerUI();

    timerInterval = setInterval(() => {
        if (!gameActive) {
            clearInterval(timerInterval);
            return;
        }

        timeRemaining--;
        updateTimerUI();

        if (timeRemaining <= 3 && timeRemaining > 0) {
            playSound('warning');
        }

        if (timeRemaining <= 0) {
            clearInterval(timerInterval);
            handleTimeout();
        }
    }, 1000);
}

function stopTurnTimer() {
    clearInterval(timerInterval);
}

function updateTimerUI() {
    timerDisplay.textContent = `⚡ ${timeRemaining}s`;
    const pct = (timeRemaining / TURN_TIME_LIMIT) * 100;
    timerBar.style.width = `${pct}%`;
}

function handleTimeout() {
    gameActive = false;
    stopTurnTimer();

    // Neutralize scoreboard active highlights
    scoreCardX.classList.remove('active-x');
    scoreCardO.classList.remove('active-o');

    // Trigger timeout sci-fi buzzer
    playSound('timeout');

    // Determine target winner (the other player)
    const winner = currentPlayer === 'X' ? 'O' : 'X';
    scores[gameMode][winner]++;
    saveScores();
    updateScoreUI();

    // Update UI status to state timeout forfeit
    timerDisplay.textContent = '⚡ 0s';
    timerBar.style.width = '0%';
    statusPanel.className = `status-panel win-${winner.toLowerCase()}`;
    
    if (gameMode === 'pve') {
        statusText.textContent = winner === 'O' ? 'You timed out! AI Bot Wins!' : 'AI Bot timed out! You Win!';
    } else {
        statusText.textContent = `Player ${currentPlayer} timed out! Player ${winner} Wins!`;
    }
}

// --- Game Logic Operations ---
function updateTurnIndicator() {
    if (!gameActive) return;
    
    if (currentPlayer === 'X') {
        statusPanel.className = 'status-panel turn-x';
        statusText.textContent = "Player X's Turn";
        
        scoreCardX.classList.add('active-x');
        scoreCardO.classList.remove('active-o');
    } else {
        statusPanel.className = 'status-panel turn-o';
        statusText.textContent = gameMode === 'pve' ? "AI Bot's Turn" : "Player O's Turn";
        
        scoreCardO.classList.add('active-o');
        scoreCardX.classList.remove('active-x');
    }

    // Dynamic Turn Timer kick-off
    startTurnTimer();
}

function handleCellClick(e) {
    // If PvE and O's turn, do not allow user to click
    if (gameMode === 'pve' && currentPlayer === 'O') return;

    const cell = e.target.closest('.cell');
    if (!cell || !gameActive) return;

    const index = parseInt(cell.getAttribute('data-index'));

    // Prevent duplicate placement on filled cells
    if (boardState[index] !== '') return;

    // Record turn in array
    boardState[index] = currentPlayer;
    cell.classList.add('filled');

    // Create the neon symbol element
    const symbol = document.createElement('div');
    symbol.className = `symbol-${currentPlayer.toLowerCase()}`;
    cell.appendChild(symbol);

    // Play click synth sound
    playSound(currentPlayer === 'X' ? 'click-x' : 'click-o');

    // Assess game conclusion
    const winPattern = checkWinner();
    if (winPattern) {
        handleGameEnd('win', winPattern);
    } else if (checkDraw()) {
        handleGameEnd('draw');
    } else {
        // Swap active player turns
        currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
        updateTurnIndicator();

        // If game mode is bot mode and it's O's turn, run AI
        if (gameMode === 'pve' && currentPlayer === 'O') {
            makeBotMove();
        }
    }
}

// --- AI Bot Decision Making (Heuristic Gomoku Model for 9x9) ---
function makeBotMove() {
    if (!gameActive || currentPlayer !== 'O') return;

    // Display thinking status
    statusPanel.className = 'status-panel turn-o';
    statusText.textContent = "AI Bot is thinking...";

    setTimeout(() => {
        // 15% random, 85% smart heuristic to keep it engaging and beatable
        let bestMove;
        if (Math.random() < 0.85) {
            bestMove = getHeuristicBestMove();
        } else {
            let openCells = [];
            for (let i = 0; i < 81; i++) {
                if (boardState[i] === '') openCells.push(i);
            }
            bestMove = openCells[Math.floor(Math.random() * openCells.length)];
        }

        if (bestMove !== undefined && bestMove !== null && boardState[bestMove] === '') {
            boardState[bestMove] = 'O';
            const cell = boardEl.querySelector(`.cell[data-index="${bestMove}"]`);
            cell.classList.add('filled');

            const symbol = document.createElement('div');
            symbol.className = 'symbol-o';
            cell.appendChild(symbol);

            playSound('click-o');

            const winPattern = checkWinner();
            if (winPattern) {
                handleGameEnd('win', winPattern);
            } else if (checkDraw()) {
                handleGameEnd('draw');
            } else {
                currentPlayer = 'X';
                updateTurnIndicator();
            }
        }
    }, 500); // Natural thinking delay
}

function getHeuristicBestMove() {
    const size = 9;
    let bestScore = -Infinity;
    let bestMoves = [];

    // Evaluate scores for all prospective open cells
    for (let i = 0; i < 81; i++) {
        if (boardState[i] !== '') continue;

        let score = evaluateCellScore(i);

        // Center-proximity scoring bias
        const row = Math.floor(i / size);
        const col = i % size;
        const distToCenter = Math.abs(row - 4) + Math.abs(col - 4);
        score += (8 - distToCenter) * 1.5;

        if (score > bestScore) {
            bestScore = score;
            bestMoves = [i];
        } else if (score === bestScore) {
            bestMoves.push(i);
        }
    }

    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function evaluateCellScore(index) {
    const size = 9;
    const row = Math.floor(index / size);
    const col = index % size;
    let totalScore = 0;

    const directions = [
        { dr: 0, dc: 1 },   // Horizontal
        { dr: 1, dc: 0 },   // Vertical
        { dr: 1, dc: 1 },   // Diagonal Down-Right
        { dr: 1, dc: -1 }   // Diagonal Down-Left
    ];

    for (const dir of directions) {
        const offensiveScore = evaluateLine(row, col, dir.dr, dir.dc, 'O');
        const defensiveScore = evaluateLine(row, col, dir.dr, dir.dc, 'X');

        // Prioritize winning (offensive) over blocking (defensive) slightly
        totalScore += offensiveScore + defensiveScore * 0.9;
    }

    return totalScore;
}

function evaluateLine(row, col, dr, dc, symbol) {
    const size = 9;
    let count = 1;
    let openEnds = 0;

    // Scan positive directional offset
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < size && c >= 0 && c < size && boardState[r * size + c] === symbol) {
        count++;
        r += dr;
        c += dc;
    }
    if (r >= 0 && r < size && c >= 0 && c < size && boardState[r * size + c] === '') {
        openEnds++;
    }

    // Scan negative directional offset
    r = row - dr;
    c = col - dc;
    while (r >= 0 && r < size && c >= 0 && c < size && boardState[r * size + c] === symbol) {
        count++;
        r -= dr;
        c -= dc;
    }
    if (r >= 0 && r < size && c >= 0 && c < size && boardState[r * size + c] === '') {
        openEnds++;
    }

    // Score weight mapping
    if (count >= 5) return 100000; // Winning move
    if (count === 4) {
        return openEnds === 2 ? 10000 : (openEnds === 1 ? 2500 : 0);
    }
    if (count === 3) {
        return openEnds === 2 ? 1500 : (openEnds === 1 ? 400 : 0);
    }
    if (count === 2) {
        return openEnds === 2 ? 200 : (openEnds === 1 ? 50 : 0);
    }
    return 0;
}

// Dynamic winner scanning for 9x9 board with WIN_LENGTH = 5
function checkWinner() {
    const size = 9;
    const winLength = WIN_LENGTH;

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            const index = r * size + c;
            const symbol = boardState[index];
            if (symbol === '') continue;

            // 1. Horizontal
            if (c <= size - winLength) {
                let match = true;
                let pattern = [index];
                for (let k = 1; k < winLength; k++) {
                    if (boardState[r * size + (c + k)] !== symbol) {
                        match = false;
                        break;
                    }
                    pattern.push(r * size + (c + k));
                }
                if (match) return pattern;
            }

            // 2. Vertical
            if (r <= size - winLength) {
                let match = true;
                let pattern = [index];
                for (let k = 1; k < winLength; k++) {
                    if (boardState[(r + k) * size + c] !== symbol) {
                        match = false;
                        break;
                    }
                    pattern.push((r + k) * size + c);
                }
                if (match) return pattern;
            }

            // 3. Diagonal Down-Right
            if (r <= size - winLength && c <= size - winLength) {
                let match = true;
                let pattern = [index];
                for (let k = 1; k < winLength; k++) {
                    if (boardState[(r + k) * size + (c + k)] !== symbol) {
                        match = false;
                        break;
                    }
                    pattern.push((r + k) * size + (c + k));
                }
                if (match) return pattern;
            }

            // 4. Diagonal Up-Right
            if (r >= winLength - 1 && c <= size - winLength) {
                let match = true;
                let pattern = [index];
                for (let k = 1; k < winLength; k++) {
                    if (boardState[(r - k) * size + (c + k)] !== symbol) {
                        match = false;
                        break;
                    }
                    pattern.push((r - k) * size + (c + k));
                }
                if (match) return pattern;
            }
        }
    }
    return null;
}

function checkDraw() {
    return boardState.every(cell => cell !== '');
}

// Dynamic mathematical coordinate calculation for SVG laser line
function drawWinningLine(pattern) {
    const size = 9;
    const cellSize = 300 / size; // 33.333

    const startIdx = pattern[0];
    const endIdx = pattern[pattern.length - 1];

    const startRow = Math.floor(startIdx / size);
    const startCol = startIdx % size;
    const endRow = Math.floor(endIdx / size);
    const endCol = endIdx % size;

    const x1 = (startCol + 0.5) * cellSize;
    const y1 = (startRow + 0.5) * cellSize;
    const x2 = (endCol + 0.5) * cellSize;
    const y2 = (endRow + 0.5) * cellSize;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const lineLength = Math.sqrt(dx * dx + dy * dy);

    winningLine.setAttribute('x1', x1);
    winningLine.setAttribute('y1', y1);
    winningLine.setAttribute('x2', x2);
    winningLine.setAttribute('y2', y2);

    winningLine.style.strokeDasharray = lineLength;
    winningLine.style.strokeDashoffset = lineLength;

    winningLine.className.baseVal = `winning-line draw-line-${currentPlayer.toLowerCase()}`;
}

// Game Over Finalization
function handleGameEnd(result, winPattern = null) {
    gameActive = false;
    stopTurnTimer(); // Freeze turn countdown immediately

    // Neutralize scoreboard highlighting
    scoreCardX.classList.remove('active-x');
    scoreCardO.classList.remove('active-o');

    if (result === 'win') {
        scores[gameMode][currentPlayer]++;
        saveScores();
        updateScoreUI();
        playSound('win');

        // Draw dynamic laser winner line
        drawWinningLine(winPattern);

        // Highlight cells of winner
        winPattern.forEach(index => {
            const cell = boardEl.querySelector(`.cell[data-index="${index}"]`);
            cell.classList.add('winning-cell', `winning-cell-${currentPlayer.toLowerCase()}`);
        });

        // Set status text
        statusPanel.className = `status-panel win-${currentPlayer.toLowerCase()}`;
        statusText.textContent = gameMode === 'pve' && currentPlayer === 'O' ? 'AI Bot Wins!' : `Player ${currentPlayer} Wins!`;
    } else {
        // Draw State
        scores[gameMode].draw++;
        saveScores();
        updateScoreUI();
        playSound('draw');

        statusPanel.className = 'status-panel status-draw';
        statusText.textContent = 'Draw Game';
    }
}

// --- Restart and Resets Functions ---
function restartGame() {
    stopTurnTimer(); // Reset existing timer loops
    boardState = Array(81).fill('');
    gameActive = true;

    playSound('reset');

    // Purge elements from DOM and rebuild board
    buildBoard();

    // Reset Laser Winning line
    winningLine.className.baseVal = 'winning-line';
    winningLine.setAttribute('x1', '0');
    winningLine.setAttribute('y1', '0');
    winningLine.setAttribute('x2', '0');
    winningLine.setAttribute('y2', '0');

    // Switch starting player for fairness, or default X
    currentPlayer = 'X';
    updateTurnIndicator();
}

function resetScores() {
    playSound('reset');
    scores[gameMode] = { X: 0, O: 0, draw: 0 };
    saveScores();
    updateScoreUI();
    restartGame();
}

// --- Event Listeners Initialization ---
boardEl.addEventListener('click', handleCellClick);
btnRestart.addEventListener('click', restartGame);
btnResetScore.addEventListener('click', resetScores);

btnPvP.addEventListener('click', () => {
    if (gameMode === 'pvp') return;
    gameMode = 'pvp';
    btnPvP.classList.add('active');
    btnPvE.classList.remove('active');
    localStorage.setItem(LOCAL_STORAGE_MODE, 'pvp');
    playSound('reset');
    updateScoreboardLabels();
    updateScoreUI();
    restartGame();
});

btnPvE.addEventListener('click', () => {
    if (gameMode === 'pve') return;
    gameMode = 'pve';
    btnPvP.classList.remove('active');
    btnPvE.classList.add('active');
    localStorage.setItem(LOCAL_STORAGE_MODE, 'pve');
    playSound('reset');
    updateScoreboardLabels();
    updateScoreUI();
    restartGame();
});

// Init states
initTheme();
initMode();
initScores();
updateTurnIndicator();
