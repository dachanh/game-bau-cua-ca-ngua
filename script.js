const mascots = [
    { id: 'bau', name: 'Bầu', img: 'assets/bau.png' },
    { id: 'cua', name: 'Cua', img: 'assets/cua.png' },
    { id: 'tom', name: 'Tôm', img: 'assets/tom.png' },
    { id: 'ca', name: 'Cá', img: 'assets/ca.png' },
    { id: 'ga', name: 'Gà', img: 'assets/ga.png' },
    { id: 'nai', name: 'Nai', img: 'assets/nai.png' }
];

// Determine Backend URL (Ask user to configure if needed)
const BACKEND_URL = "http://localhost:3000";
let socket;
let myUserId = null;
let isDealer = false;
let isMuted = false;

// DOM Elements
const loginOverlay = document.getElementById('login-overlay');
const gameApp = document.getElementById('game-app');
const usernameInput = document.getElementById('username-input');
const joinBtn = document.getElementById('join-btn');
const dealerControls = document.getElementById('dealer-controls');
const bgm = document.getElementById('bgm');
const sfxShake = document.getElementById('sfx-shake');

// --- Initialization ---

document.addEventListener('DOMContentLoaded', () => {
    initUI();
});

function initUI() {
    renderBoard();

    // Login Event
    joinBtn.addEventListener('click', () => {
        const username = usernameInput.value.trim();
        if (username) {
            connectToGame(username);
        } else {
            alert("Vui lòng nhập tên!");
        }
    });

    // Audio Controls
    document.getElementById('mute-btn').addEventListener('click', toggleMute);

    // Dealer Controls
    document.getElementById('roll-btn').addEventListener('click', requestRoll);
    document.getElementById('reset-btn').addEventListener('click', requestReset);

    // Unlock Audio on interaction
    document.body.addEventListener('click', unlockAudio, { once: true });
    document.body.addEventListener('touchstart', unlockAudio, { once: true });
}

// --- Socket.io Logic ---

function connectToGame(username) {
    // 1. Initialize Socket
    socket = io(BACKEND_URL);

    // 2. Handle Connection
    socket.on('connect', () => {
        console.log("Connected to backend!");
        // Login Request
        socket.emit('join_game', { username: username });
    });

    // 3. Game Events
    socket.on('state_update', (gameState) => {
        renderGameState(gameState);
    });

    socket.on('shake_started', (data) => {
        playShakeAnimation(data.duration || 2000);
    });

    socket.on('dice_result', (data) => {
        displayResult(data.result);
    });

    socket.on('error', (err) => {
        alert("Lỗi: " + err.message);
    });

    // Transition UI
    loginOverlay.classList.add('hidden');
    gameApp.classList.remove('hidden');
    document.getElementById('player-name').textContent = username;
}

// --- Game Logic (Client Side) ---

function placeBet(mascotId) {
    if (!socket) return;
    // Emit bet to server
    // Note: We don't update UI immediately, we wait for state_update to confirm
    socket.emit('place_bet', { mascotId: mascotId, amount: 10 });
}

function requestRoll() {
    if (socket && isDealer) {
        // Optimistic UI update for audio
        startMusic();
        socket.emit('request_roll');
    }
}

function requestReset() {
    if (socket && isDealer) {
        socket.emit('reset_game');
    }
}

// --- Rendering ---

function renderGameState(state) {
    // 1. Identify My User
    // Assuming socket.id is the userId for simplicity, or server sends it back
    // For this simple ver, we'll scan users list matching our socket.id
    const me = state.users.find(u => u.id === socket.id);
    if (me) {
        document.getElementById('balance').textContent = me.balance;
        updateDealerStatus(me.isDealer);
        myUserId = me.id;
    }

    // 2. Render Bets
    // Clear previous bets visually
    document.querySelectorAll('.bet-amount').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.bet-item').forEach(el => el.classList.remove('selected'));

    for (const [mascotId, userBets] of Object.entries(state.bets)) {
        // Calculate total bet on this mascot (or just show my bet? Let's show Total / My Bet)
        // For simplicity, showing Total Bet on the mascot
        let total = 0;
        let myBet = 0;

        for (const [uid, amount] of Object.entries(userBets)) {
            total += amount;
            if (uid === myUserId) myBet += amount;
        }

        if (total > 0) {
            const display = document.getElementById(`bet-${mascotId}`);
            if (display) {
                display.style.display = 'block';
                display.textContent = `${total} (Của bạn: ${myBet})`;

                // Highlight if I bet
                if (myBet > 0) {
                    document.querySelector(`.bet-item[data-id="${mascotId}"]`).classList.add('selected');
                }
            }
        }
    }
}

function updateDealerStatus(amIDealer) {
    isDealer = amIDealer;
    if (isDealer) {
        dealerControls.classList.remove('hidden');
    } else {
        dealerControls.classList.add('hidden');
    }
}

function renderBoard() {
    const board = document.getElementById('betting-board');
    board.innerHTML = '';

    mascots.forEach(mascot => {
        const item = document.createElement('div');
        item.className = 'bet-item';
        item.dataset.id = mascot.id;
        item.onclick = () => placeBet(mascot.id);

        const img = document.createElement('img');
        img.src = mascot.img;
        img.alt = mascot.name;

        const betDisplay = document.createElement('div');
        betDisplay.className = 'bet-amount';
        betDisplay.id = `bet-${mascot.id}`;
        betDisplay.style.display = 'none';

        item.appendChild(img);
        item.appendChild(betDisplay);
        board.appendChild(item);
    });
}

function playShakeAnimation(duration) {
    const displayContainer = document.getElementById('dice-container');
    const bowlContainer = document.getElementById('shaking-bowl');

    // Audio
    if (!isMuted && sfxShake) {
        sfxShake.currentTime = 0;
        sfxShake.play().catch(e => console.error(e));
    }

    // Visuals
    displayContainer.innerHTML = '';
    displayContainer.style.display = 'none';
    bowlContainer.classList.add('visible');
    bowlContainer.querySelector('img').classList.add('spinning');

    // Note: We don't stop strictly at duration, we wait for 'dice_result' event.
    // But we can set a minimum spin time.
}

function displayResult(resultIds) {
    const displayContainer = document.getElementById('dice-container');
    const bowlContainer = document.getElementById('shaking-bowl');

    // Stop Animation
    bowlContainer.querySelector('img').classList.remove('spinning');
    bowlContainer.classList.remove('visible');
    displayContainer.style.display = 'flex';

    displayContainer.innerHTML = '';

    resultIds.forEach(id => {
        const mascot = mascots.find(m => m.id === id);
        if (mascot) {
            const die = document.createElement('div');
            die.className = 'dice';
            const img = document.createElement('img');
            img.src = mascot.img;
            die.appendChild(img);
            displayContainer.appendChild(die);
        }
    });
}

// --- Audio Utils ---
function unlockAudio() {
    if (!isMuted && bgm) {
        bgm.play().catch(e => console.log("BGM Autoplay prevented"));
    }
}

function startMusic() {
    if (!isMuted && bgm && bgm.paused) {
        bgm.play().catch(e => console.log(e));
    }
}

function toggleMute() {
    isMuted = !isMuted;
    if (bgm) bgm.muted = isMuted;
    if (sfxShake) sfxShake.muted = isMuted;

    if (!isMuted) startMusic();

    document.getElementById('mute-btn').textContent = isMuted ? '🔇' : '🔊';
}
