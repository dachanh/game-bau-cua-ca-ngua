const mascots = [
    { id: 'bau', name: 'Bầu', img: 'assets/bau.png' },
    { id: 'cua', name: 'Cua', img: 'assets/cua.png' },
    { id: 'tom', name: 'Tôm', img: 'assets/tom.png' },
    { id: 'ca', name: 'Cá', img: 'assets/ca.png' },
    { id: 'ga', name: 'Gà', img: 'assets/ga.png' },
    { id: 'nai', name: 'Nai', img: 'assets/nai.png' }
];

let bets = {};
let balance = 1000;
let isMuted = false;
const bgm = document.getElementById('bgm');
const sfxShake = document.getElementById('sfx-shake');

document.addEventListener('DOMContentLoaded', () => {
    initGame();
});

function initGame() {
    // Sanity check balance
    if (isNaN(balance)) balance = 1000;

    renderBoard();
    updateBalanceDisplay();

    document.getElementById('roll-btn').addEventListener('click', () => {
        startMusic();
        rollDice();
    });
    document.getElementById('reset-btn').addEventListener('click', resetBets);
    document.getElementById('mute-btn').addEventListener('click', toggleMute);

    // Unmute and play on first interaction (click or touch)
    const unlockAudio = () => {
        startMusic();
        document.body.removeEventListener('click', unlockAudio);
        document.body.removeEventListener('touchstart', unlockAudio);
    };

    document.body.addEventListener('click', unlockAudio);
    document.body.addEventListener('touchstart', unlockAudio);
}

function startMusic() {
    if (player && typeof player.playVideo === 'function') {
        if (player.getPlayerState() !== YT.PlayerState.PLAYING) {
            player.playVideo();
        }

        if (!isMuted) {
            player.unMute();
            player.setVolume(50);
        }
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

function placeBet(mascotId) {
    // Recovery for NaN
    if (isNaN(balance)) {
        balance = 1000;
        updateBalanceDisplay();
    }

    if (balance < 10) {
        alert("Bạn đã hết tiền!");
        return;
    }

    balance -= 10;
    bets[mascotId] = (bets[mascotId] || 0) + 10;

    updateBalanceDisplay();
    updateBetDisplay(mascotId);
}

function updateBetDisplay(mascotId) {
    const display = document.getElementById(`bet-${mascotId}`);
    const amount = bets[mascotId];

    if (amount > 0) {
        display.style.display = 'block';
        display.textContent = amount;
        document.querySelector(`.bet-item[data-id="${mascotId}"]`).classList.add('selected');
    } else {
        display.style.display = 'none';
        document.querySelector(`.bet-item[data-id="${mascotId}"]`).classList.remove('selected');
    }
}

function updateBalanceDisplay() {
    // Ensure display is safe
    const displayBalance = isNaN(balance) ? 0 : balance;
    document.getElementById('balance').textContent = displayBalance;
}

function resetBets() {
    for (const [id, amount] of Object.entries(bets)) {
        if (!isNaN(amount)) {
            balance += amount;
        }
    }
    bets = {};
    updateBalanceDisplay();
    mascots.forEach(m => updateBetDisplay(m.id));
}

function rollDice() {
    const result = [];
    const rollBtn = document.getElementById('roll-btn');
    const displayContainer = document.getElementById('dice-container');
    const bowlContainer = document.getElementById('shaking-bowl');

    rollBtn.disabled = true;

    // Play shake sound
    if (!isMuted && sfxShake) {
        sfxShake.currentTime = 0;
        sfxShake.play().catch(e => console.error("SFX error", e));
    }

    // Hide current dice/results
    displayContainer.innerHTML = '';
    displayContainer.style.display = 'none';

    // Show and spin bowl
    bowlContainer.classList.add('visible');
    bowlContainer.querySelector('img').classList.add('spinning');

    setTimeout(() => {
        // Stop spinning and hide bowl
        bowlContainer.querySelector('img').classList.remove('spinning');
        bowlContainer.classList.remove('visible');
        displayContainer.style.display = 'flex';

        for (let i = 0; i < 3; i++) {
            const randomIndex = Math.floor(Math.random() * 6);
            result.push(mascots[randomIndex]);
        }

        displayResult(result);
        calculateWinnings(result);

        rollBtn.disabled = false;
    }, 2000); // 2s delay
}

function displayResult(result) {
    const container = document.getElementById('dice-container');
    container.innerHTML = '';

    result.forEach(item => {
        const die = document.createElement('div');
        die.className = 'dice';
        const img = document.createElement('img');
        img.src = item.img;
        die.appendChild(img);
        container.appendChild(die);
    });
}

function calculateWinnings(result) {
    let winnings = 0;
    const resultIds = result.map(m => m.id);

    for (const [betId, betAmount] of Object.entries(bets)) {
        const count = resultIds.filter(id => id === betId).length;

        if (count > 0 && !isNaN(betAmount)) {
            winnings += betAmount + (betAmount * count);
        }
    }

    if (winnings > 0) {
        if (isNaN(balance)) balance = 0;
        balance += winnings;
    }

    bets = {};
    mascots.forEach(m => updateBetDisplay(m.id));
    updateBalanceDisplay();
}

function toggleMute() {
    isMuted = !isMuted;

    if (bgm) bgm.muted = isMuted;
    if (sfxShake) sfxShake.muted = isMuted;

    if (!isMuted) {
        startMusic();
    }

    document.getElementById('mute-btn').textContent = isMuted ? '🔇' : '🔊';
}
