// --- Benny's Connect Four ---
// Based on Chess/Checkers template with scan/select accessibility

// --- Configuration & Constants ---
const config = {
    longPress: 3000,     // 3 seconds for backward scanning intent
    repeatInterval: 2000, // Default fallback
    enterLongPress: 5000, // long Enter outside play is ignored; Pause is a scan stop in play
    scanSpeeds: [
        { label: '1 Second', val: 1000 },
        { label: '2 Seconds', val: 2000 },
        { label: '3 Seconds', val: 3000 },
        { label: '5 Seconds', val: 5000 }
    ],
    rows: 6,
    cols: 7,
    winLength: 4
};

const themes = [
    { name: 'Default', bg: 'linear-gradient(135deg, #ff4b1f, #ff9068)' },
    { name: 'Ocean', bg: 'linear-gradient(135deg, #2193b0, #6dd5ed)' },
    { name: 'Midnight', bg: 'linear-gradient(135deg, #232526, #414345)' },
    { name: 'Forest', bg: 'linear-gradient(135deg, #134e5e, #71b280)' },
    { name: 'Sunset', bg: 'linear-gradient(135deg, #f12711, #f5af19)' },
    { name: 'Lavender', bg: 'linear-gradient(135deg, #834d9b, #d04ed6)' },
    { name: 'Classic Blue', bg: 'linear-gradient(135deg, #1a237e, #3949ab)' }
];

const highlightColors = [
    'Yellow', 'Cyan', 'Lime', 'Magenta', 'Red', 'Orange', 'Gold', 'DeepSkyBlue', 'SpringGreen', 'Violet'
];

const playerColors = [
    { name: 'Red', hex: '#d32f2f' },
    { name: 'Yellow', hex: '#fbc02d' },
    { name: 'Blue', hex: '#1976d2' },
    { name: 'Green', hex: '#388e3c' },
    { name: 'Purple', hex: '#7b1fa2' },
    { name: 'Orange', hex: '#f57c00' },
    { name: 'Pink', hex: '#e91e63' },
    { name: 'Teal', hex: '#00897b' }
];

// --- Game State ---
const state = {
    mode: 'menu', // menu, game, pause, gameover
    menuState: 'main', // main, settings
    gameMode: 'single', // single, two

    // Board: 6 rows x 7 columns, 0 = empty, 1 = P1, -1 = P2
    board: [],

    turn: 1, // 1 for Player 1, -1 for Player 2

    // Scanning state
    scanIndex: 0, // Current column being scanned (0-6)
    scanItems: [], // List of available columns

    // Menu indices
    menuIndex: 0,
    pauseIndex: 0,
    pauseMenuState: 'main',

    // Winning cells for animation
    winningCells: [],

    input: {
        spaceHeld: false,
        enterHeld: false,
        spaceTime: 0,
        enterTime: 0,
        enterLongTriggered: false
    },
    timers: {
        space: null,
        enter: null,
        autoScan: null,
        spaceRepeat: null,
        status: null
    }
};

const settings = {
    experience: 'immersive',
    highContrast: false,
    motion: 'system',
    landingSpeech: false,
    themeIndex: 0,
    tts: true,
    sound: true,
    p1ColorIndex: 0, // Red
    p2ColorIndex: 1, // Yellow
    highlightColorIndex: 0, // Yellow
    autoScan: false,
    scanSpeedIndex: 1, // Default 2 Seconds
    highlightStyle: 'outline' // 'outline' or 'full'
};

// --- Sounds ---
let audioCtx = null;
function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(()=>{});
    return audioCtx;
}

window.addEventListener('touchstart', () => { getAudioCtx(); }, { once: true, passive: true });
window.addEventListener('click', () => { getAudioCtx(); }, { once: true });

function playSound(type) {
    if (!settings.sound) return;

    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    if (type === 'scan') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.05);
    } else if (type === 'select') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(660, ctx.currentTime);
        gainNode.gain.setValueAtTime(0.063, ctx.currentTime); // under the TTS voice (2026-12-08): was 0.1
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
    } else if (type === 'drop') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(500, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(200, ctx.currentTime + 0.3);
        gainNode.gain.setValueAtTime(0.063, ctx.currentTime); // under the TTS voice (2026-12-08): was 0.2
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
    } else if (type === 'win') {
        // Victory fanfare
        const notes = [523, 659, 784, 1047]; // C5, E5, G5, C6
        notes.forEach((freq, i) => {
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.connect(g);
            g.connect(ctx.destination);
            o.type = 'sine';
            o.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.15);
            g.gain.setValueAtTime(0.075, ctx.currentTime + i * 0.15); // under the TTS voice (2026-12-08): was 0.15
            g.gain.linearRampToValueAtTime(0, ctx.currentTime + i * 0.15 + 0.3);
            o.start(ctx.currentTime + i * 0.15);
            o.stop(ctx.currentTime + i * 0.15 + 0.3);
        });
    } else if (type === 'error') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, ctx.currentTime);
        gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
    }
}

// --- Initialization ---

window.onload = init;

function init() {
    Boardwalk.city();
    loadSettings();
    applyTheme();
    setupInput();
    createDOMStructure();

    // Scan Manager Integration - sync settings across apps
    if (window.NarbeScanManager) {
        window.NarbeScanManager.subscribe(() => {
            const controls = document.querySelector('.controls');
            if (controls) controls.textContent = controlHint();
            // If auto scan setting changed, restart or stop accordingly
            if (window.NarbeScanManager.getSettings().autoScan) {
                startAutoScan();
            } else {
                stopAutoScan();
            }
            // Refresh settings menu if it's currently displayed
            if (state.mode === 'menu' && state.menuState === 'settings') refreshCurrentMenu();
            if (state.mode === 'pause' && state.pauseMenuState === 'settings') refreshCurrentMenu();
        });

        // Initial check
        if (!window.NarbeScanManager.getSettings().autoScan) {
            stopAutoScan();
        }
    }

    showMainMenu();
}

function stopAutoScan() {
    if (state.timers.autoScan) {
        clearInterval(state.timers.autoScan);
        state.timers.autoScan = null;
    }
}

function loadSettings() {
    try {
        const saved = localStorage.getItem('bennys_connectfour_settings');
        if (saved) {
            const parsed = JSON.parse(saved);
            for (const key of Object.keys(settings)) {
                if (typeof parsed?.[key] === typeof settings[key]) settings[key] = parsed[key];
            }
            if (settings.experience !== 'classic') settings.experience = 'immersive';
            if (!['system','reduced','full'].includes(settings.motion)) settings.motion = 'system';

            const check = (key, max, def) => {
                if (!Number.isInteger(settings[key]) || settings[key] < 0 || settings[key] >= max) {
                    settings[key] = def;
                }
            };

            check('themeIndex', themes.length, 0);
            check('p1ColorIndex', playerColors.length, 0);
            check('p2ColorIndex', playerColors.length, 1);
            if (settings.p1ColorIndex === settings.p2ColorIndex) settings.p2ColorIndex = (settings.p1ColorIndex + 1) % playerColors.length;
            check('highlightColorIndex', highlightColors.length, 0);
            check('scanSpeedIndex', config.scanSpeeds.length, 1);

            if (settings.highlightStyle !== 'outline' && settings.highlightStyle !== 'full') {
                settings.highlightStyle = 'outline';
            }
        } else {
            saveSettings();
        }
    } catch(e) {
        // A denied or corrupt local store must not prevent play.
    }
}

function saveSettings() {
    // Game-local choices live here. Speech and scanning remain owned by the Hub.
    try { localStorage.setItem('bennys_connectfour_settings', JSON.stringify(settings)); }
    catch { /* Storage unavailable. Keep current session preferences. */ }
}

function createDOMStructure() {
    const mainContent = document.getElementById('main-content');

    // Menu
    const menuContainer = document.createElement('div');
    menuContainer.id = 'menu-container';
    menuContainer.className = 'menu-container';
    mainContent.appendChild(menuContainer);

    // Game Board Container
    const gameContainer = document.createElement('div');
    gameContainer.id = 'game-board-container';
    gameContainer.className = 'game-container';
    gameContainer.style.display = 'none';

    // Turn Indicator
    const turnIndicator = document.createElement('div');
    turnIndicator.id = 'turn-indicator';
    turnIndicator.className = 'turn-indicator';
    gameContainer.appendChild(turnIndicator);
    const rack = document.createElement('div');
    rack.className = 'rack';
    gameContainer.appendChild(rack);

    // Column Selector (arrows above board)
    const columnSelector = document.createElement('div');
    columnSelector.id = 'column-selector';
    columnSelector.className = 'column-selector';
    for (let c = 0; c < config.cols; c++) {
        const arrow = document.createElement('button');
        arrow.id = `arrow-${c}`;
        arrow.className = 'column-arrow';
        arrow.textContent = String(c + 1);
        arrow.setAttribute('aria-label', 'Column ' + (c + 1));
        arrow.onclick = () => handleColumnClick(c);
        columnSelector.appendChild(arrow);
    }
    rack.appendChild(columnSelector);

    // Board
    const board = document.createElement('div');
    board.id = 'connect-four-board';
    board.className = 'connect-four-board';
    rack.appendChild(board);
    const feedback = document.createElement('div');
    feedback.id = 'last-move';
    gameContainer.appendChild(feedback);

    mainContent.appendChild(gameContainer);

    // Pause Overlay
    const pauseOverlay = document.createElement('div');
    pauseOverlay.id = 'pause-overlay';
    pauseOverlay.className = 'pause-overlay';
    pauseOverlay.style.display = 'none';
    document.body.appendChild(pauseOverlay);

    // Pause Icon
    const pauseIcon = document.createElement('button');
    pauseIcon.id = 'pause-button-icon';
    pauseIcon.className = 'pause-button-icon';
    pauseIcon.textContent = 'Ⅱ  Pause';
    pauseIcon.title = "Pause Game";
    pauseIcon.style.display = 'none';
    pauseIcon.onclick = () => {
        if (state.mode === 'game') {
            openPauseMenu();
        }
    };
    document.body.appendChild(pauseIcon);
}

// --- Menu System ---

const menus = {
    main: [
        { text: "Single Player", action: () => startGame('single') },
        { text: "Two Player", action: () => startGame('two') },
        { text: "Settings", action: () => showMenu('settings') },
        { text: "Exit", action: () => {
            speak("Exiting to Hub");
            setTimeout(() => {
                if (window.parent && window.parent !== window) {
                    window.parent.postMessage({ action: 'focusBackButton' }, '*');
                } else {
                    window.location.href = '/bennyshub/index.html';
                }
            }, 500);
        } }
    ],
    settings: [
        { text: () => 'Experience: ' + (settings.experience==='immersive'?'Immersive 3D':'Classic 2D'),
          action: () => chooseView('experience',['classic','immersive']) },
        { text: () => 'Motion: ' + ({system:'System',full:'Full',reduced:'Reduced'})[settings.motion],
          action: () => chooseView('motion',['system','full','reduced']) },
        { text: () => 'High contrast: ' + (settings.highContrast?'On':'Off'), action: () => toggleSetting('highContrast') },
        { text: () => 'Speak landing row: ' + (settings.landingSpeech?'On':'Off'), action: () => toggleSetting('landingSpeech') },
        {
            text: () => `TTS: ${window.NarbeVoiceManager ? (window.NarbeVoiceManager.getSettings().ttsEnabled ? 'On' : 'Off') : (settings.tts ? 'On' : 'Off')}`,
            action: () => toggleSetting('tts'),
            onPrev: () => toggleSetting('tts')
        },
        {
            text: () => `Sound: ${settings.sound ? 'On' : 'Off'}`,
            action: () => toggleSetting('sound'),
            onPrev: () => toggleSetting('sound')
        },
        {
            text: () => `Theme: ${themes[settings.themeIndex].name}`,
            action: () => cycleSetting('themeIndex', 1, themes.length),
            onPrev: () => cycleSetting('themeIndex', -1, themes.length)
        },
        {
            text: () => `Highlight: ${settings.highlightStyle === 'outline' ? 'Outline' : 'Full Cell'}`,
            action: () => toggleHighlightStyle(),
            onPrev: () => toggleHighlightStyle()
        },
        {
            text: () => `P1 Color: ${playerColors[settings.p1ColorIndex].name} <span class="color-swatch-circle" style="background-color:${playerColors[settings.p1ColorIndex].hex};"></span>`,
            action: () => cycleColor('p1ColorIndex', 1),
            onPrev: () => cycleColor('p1ColorIndex', -1)
        },
        {
            text: () => `P2 Color: ${playerColors[settings.p2ColorIndex].name} <span class="color-swatch-circle" style="background-color:${playerColors[settings.p2ColorIndex].hex};"></span>`,
            action: () => cycleColor('p2ColorIndex', 1),
            onPrev: () => cycleColor('p2ColorIndex', -1)
        },
        {
            text: () => `Highlight Color: ${highlightColors[settings.highlightColorIndex]}`,
            action: () => cycleSetting('highlightColorIndex', 1, highlightColors.length),
            onPrev: () => cycleSetting('highlightColorIndex', -1, highlightColors.length)
        },
        {
            text: () => {
                if(window.NarbeScanManager) return `Auto Scan: ${window.NarbeScanManager.getSettings().autoScan ? 'On' : 'Off'}`;
                return `Auto Scan: ${settings.autoScan ? 'On' : 'Off'}`;
            },
            action: () => {
                if(window.NarbeScanManager) {
                     window.NarbeScanManager.updateSettings({autoScan: !window.NarbeScanManager.getSettings().autoScan});
                     refreshCurrentMenu();
                } else {
                     toggleSetting('autoScan');
                }
            },
            onPrev: () => {
                 if(window.NarbeScanManager) {
                     window.NarbeScanManager.updateSettings({autoScan: !window.NarbeScanManager.getSettings().autoScan});
                     refreshCurrentMenu();
                } else {
                     toggleSetting('autoScan');
                }
            }
        },
        {
            text: () => {
                if (window.NarbeScanManager) {
                    const seconds = NarbeScanManager.getScanInterval()/1000;
                    return 'Scan Speed: ' + seconds + (seconds === 1 ? ' second' : ' seconds');
                }
                 return `Scan Speed: ${config.scanSpeeds[settings.scanSpeedIndex].label}`;
            },
            action: () => {
                if(window.NarbeScanManager) {
                    window.NarbeScanManager.cycleScanSpeed();
                    refreshCurrentMenu();
                }
                else cycleSetting('scanSpeedIndex', 1, config.scanSpeeds.length);
            },
            onPrev: () => {
                if(window.NarbeScanManager) {
                    window.NarbeScanManager.cycleScanSpeed();
                    refreshCurrentMenu();
                }
                else cycleSetting('scanSpeedIndex', -1, config.scanSpeeds.length);
            }
        },
        { text: "Back", action: () => showMainMenu() }
    ],
    pause: [
        { text: "Continue Game", action: () => resumeGame() },
        { text: "Reset Game", action: () => restartGame() },
        { text: "Settings", action: () => showPauseSettings() },
        { text: "Help", action: () => callForHelp() },
        { text: "Main Menu", action: () => showMainMenu() }
    ],
    gameover: [
        { text: 'Play Again', action: restartGame },
        { text: 'Main Menu', action: () => showMainMenu() }
    ],
    pauseSettings: []
};

// Fill pauseSettings based on settings logic
menus.pauseSettings = menus.settings.map(item => {
    if (item.text === "Back") return { text: "Back", action: () => openPauseMenu() };
    return item;
});


function renderMenu(menuName, menuItems, containerId = 'menu-container') {
    const container = document.getElementById(containerId);
    container.innerHTML = '';

    container.dataset.screen = menuName;
    container.style.display = 'grid';
    document.body.dataset.screen = menuName;
    applyTheme();

    // Add Title
    const title = document.createElement('div');
    title.className = state.mode === 'menu' ? 'menu-title' : 'pause-title';

    if (menuName === 'main') {
        title.innerHTML = '<small>Benny’s</small>Connect <em>Four</em>';
        container.insertAdjacentHTML('beforeend', Boardwalk.displayRack());
    } else {
        title.innerHTML = menuName === 'settings' ? "SETTINGS" :
                          menuName === 'pause' ? "PAUSED" :
                          menuName === 'gameover' ? state.result : "SETTINGS";
    }
    container.appendChild(title);

    const list = document.createElement('div');
    list.className = 'menu-list';
    container.appendChild(list);
    if (menuName === 'main') {
        const note = document.createElement('p');
        note.className = 'controls';
        note.textContent = controlHint();
        container.appendChild(note);
    }
    // Add Buttons
    menuItems.forEach((item, idx) => {
        const btn = document.createElement('button');
        btn.className = 'menu-button';
        btn.id = `btn-${containerId}-${idx}`;
        const txt = typeof item.text === 'function' ? item.text() : item.text;
        btn.innerHTML = txt;

        btn.onclick = () => {
           if (state.mode === 'menu') state.menuIndex = idx;
           else if (state.mode === 'pause') state.pauseIndex = idx;
           else if (state.mode === 'gameover') state.gameoverIndex = idx;
           item.action();
        };

        list.appendChild(btn);
    });

    updateHighlights();
}

function controlHint() {
    const { auto, scan, select } = window.NarbeSwitchInput.hints();
    return (auto ? 'Auto Scan' : scan + ' to scan') + ' · ' + select + ' to select';
}

function showMainMenu() {
    clearTurnTimers();
    state.mode = 'menu';
    state.menuState = 'main';
    state.menuIndex = -1; // No highlight until Space is pressed

    document.getElementById('menu-container').style.display = 'flex';
    document.getElementById('game-board-container').style.display = 'none';
    document.getElementById('pause-overlay').style.display = 'none';

    const pauseIcon = document.getElementById('pause-button-icon');
    if (pauseIcon) pauseIcon.style.display = 'none';

    renderMenu('main', menus.main);
    speak("Benny's Connect Four.");

    state.scanItems = menus.main;
    startAutoScan();
}

function showMenu(menuName) {
    state.mode = 'menu';
    state.menuState = menuName;
    state.menuIndex = -1; // No highlight until Space is pressed

    const pauseIcon = document.getElementById('pause-button-icon');
    if (pauseIcon) pauseIcon.style.display = 'none';

    renderMenu(menuName, menus[menuName]);
    state.scanItems = menus[menuName];
    speak("Settings");
    startAutoScan();
}

function openPauseMenu() {
    clearTurnTimers();
    state.mode = 'pause';
    state.pauseMenuState = 'main';
    state.pauseIndex = -1;

    const ov = document.getElementById('pause-overlay');
    ov.style.display = 'flex';

    renderMenu('pause', menus.pause, 'pause-overlay');
    state.scanItems = menus.pause;
    speak("Paused");
    startAutoScan();
}

function showPauseSettings() {
    state.pauseMenuState = 'settings';
    state.pauseIndex = -1; // No highlight until Space is pressed
    renderMenu('settings', menus.pauseSettings, 'pause-overlay');
    state.scanItems = menus.pauseSettings;
    speak("Settings");
    startAutoScan();
}

function resumeGame() {
    document.getElementById('pause-overlay').style.display = 'none';
    state.mode = 'game';
    document.body.dataset.screen = 'game';
    state.scanIndex = -1;
    updateGameScanItems();
    renderBoard();
    if (state.gameMode === 'single' && state.turn === -1) queueComputer();
    speak("Resuming Game.");
    startAutoScan();
}

// --- Settings Logic ---

function chooseView(key, values) {
    settings[key] = values[(values.indexOf(settings[key]) + 1) % values.length];
    saveSettings();
    refreshCurrentMenu();
}

function toggleSetting(key) {
    if (key === 'tts' && window.NarbeVoiceManager) {
        window.NarbeVoiceManager.toggleTTS();
        settings.tts = window.NarbeVoiceManager.getSettings().ttsEnabled;
    } else {
        settings[key] = !settings[key];
    }
    saveSettings();
    refreshCurrentMenu();
}

function cycleSetting(key, dir, max) {
    settings[key] = (settings[key] + dir + max) % max;
    saveSettings();
    if (key === 'themeIndex') applyTheme();
    refreshCurrentMenu();
}

function cycleColor(key, dir) {
    const otherKey = key === 'p1ColorIndex' ? 'p2ColorIndex' : 'p1ColorIndex';
    let nextVal = settings[key];

    do {
        nextVal = (nextVal + dir + playerColors.length) % playerColors.length;
    } while(nextVal === settings[otherKey]);

    settings[key] = nextVal;
    saveSettings();
    refreshCurrentMenu();
}

function refreshCurrentMenu() {
    if (state.mode === 'menu') {
        renderMenu(state.menuState, menus[state.menuState]);
        state.scanItems = menus[state.menuState];
        announceCurrentMenuItem();
    } else if (state.mode === 'pause') {
        const m = state.pauseMenuState === 'main' ? menus.pause : menus.pauseSettings;
        renderMenu(state.pauseMenuState === 'main' ? 'pause' : 'settings', m, 'pause-overlay');
        state.scanItems = m;
        announceCurrentMenuItem();
    }
}

function toggleHighlightStyle() {
    settings.highlightStyle = settings.highlightStyle === 'outline' ? 'full' : 'outline';
    saveSettings();
    refreshCurrentMenu();
}

// --- Game Logic ---

function initBoard() {
    state.board = [];
    for (let r = 0; r < config.rows; r++) {
        state.board.push(Array(config.cols).fill(0));
    }
    state.winningCells = [];
    state.lastMove = null;
}

function renderBoard() {
    const boardEl = document.getElementById('connect-four-board');
    boardEl.innerHTML = '';

    for (let r = 0; r < config.rows; r++) {
        for (let c = 0; c < config.cols; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.id = `cell-${r}-${c}`;

            cell.onclick = () => handleColumnClick(c);

            const pieceVal = state.board[r][c];
            if (pieceVal !== 0) {
                const piece = document.createElement('div');
                piece.className = 'piece';
                piece.id = `piece-${r}-${c}`;

                piece.dataset.player = pieceVal === 1 ? '1' : '2';
                if (state.lastMove?.r === r && state.lastMove.c === c) {
                    piece.classList.add('latest');
                    cell.classList.add('latest-cell');
                }

                // Check if this is a winning cell
                if (state.winningCells.some(wc => wc.r === r && wc.c === c)) {
                    piece.classList.add('winning');
                }

                cell.appendChild(piece);
            }

            boardEl.appendChild(cell);
        }
    }

    updateTurnIndicator();
    updateGameHighlights();
}

function updateTurnIndicator() {
    const indicator = document.getElementById('turn-indicator');
    if (!indicator) return;

    const playerName = state.turn === 1 ? "Player 1" : (state.gameMode === 'single' ? "Computer" : "Player 2");
    const next = state.turn === 1 ? '1' : '2';
    indicator.innerHTML = '<span class="piece" data-player="' + next + '"></span>' + playerName + '’s turn';
    const last = state.lastMove;
    document.getElementById('last-move').textContent = last
        ? 'Last move · Column ' + (last.c + 1) + '  /  Row ' + (last.r + 1)
        : 'Choose a column to drop your piece';
}

function startGame(mode) {
    clearTurnTimers();
    document.body.dataset.screen = 'game';
    document.getElementById('pause-overlay').style.display = 'none';
    document.querySelectorAll('.sparks').forEach(el=>el.remove());
    state.gameMode = mode;
    state.mode = 'game';
    state.turn = 1;
    state.scanIndex = -1;
    state.winningCells = [];

    document.getElementById('menu-container').style.display = 'none';
    document.getElementById('game-board-container').style.display = 'flex';

    const pauseIcon = document.getElementById('pause-button-icon');
    if (pauseIcon) pauseIcon.style.display = 'flex';

    initBoard();
    updateGameScanItems();
    renderBoard();

    speak("Game Started. Player 1's Turn.");

    startAutoScan();
}

function restartGame() {
    document.getElementById('pause-overlay').style.display = 'none';
    startGame(state.gameMode);
}

function updateGameScanItems() {
    if (state.mode !== 'game') return;

    state.scanItems = [];

    // Find columns that are not full
    for (let c = 0; c < config.cols; c++) {
        if (state.board[0][c] === 0) {
            state.scanItems.push({
                type: 'column',
                col: c,
                text: `Column ${c + 1}` + (settings.landingSpeech?', row ' + (getDropRow(c)+1):'')
            });
        }
    }

    // If no valid scan index, reset to 0
    if (state.scanIndex >= state.scanItems.length) {
        state.scanIndex = 0;
    }
}

function handleColumnClick(col) {
    if (state.mode !== 'game') return;
    if (state.gameMode === 'single' && state.turn === -1) return; // Computer's turn

    // Check if column is full
    if (state.board[0][col] !== 0) {
        playSound('error');
        speak("Column full");
        return;
    }

    dropPiece(col);
}

function dropPiece(col) {
    // Find the lowest empty row in this column
    let targetRow = -1;
    for (let r = config.rows - 1; r >= 0; r--) {
        if (state.board[r][col] === 0) {
            targetRow = r;
            break;
        }
    }

    if (targetRow === -1) return; // Column full

    // Place piece
    state.board[targetRow][col] = state.turn;

    state.lastMove = {r:targetRow,c:col};
    playSound('drop');
    // Check for win
    const winResult = checkWin(targetRow, col);
    if (winResult) {
        state.winningCells = winResult;
        renderBoard(); // Re-render to show winning animation

        const winner = state.turn === 1 ? "Player 1" : (state.gameMode === 'single' ? "Computer" : "Player 2");
        gameOver(`${winner} Wins!`);
        return;
    }

    // Check for draw
    if (isBoardFull()) {
        renderBoard();
        gameOver("It's a Draw!");
        return;
    }

    // Switch turns
    endTurn();
}

function checkWin(row, col) {
    const player = state.board[row][col];
    const directions = [
        [0, 1],  // Horizontal
        [1, 0],  // Vertical
        [1, 1],  // Diagonal down-right
        [1, -1]  // Diagonal down-left
    ];

    for (const [dr, dc] of directions) {
        const cells = [{r: row, c: col}];

        // Check in positive direction
        for (let i = 1; i < config.winLength; i++) {
            const r = row + dr * i;
            const c = col + dc * i;
            if (r >= 0 && r < config.rows && c >= 0 && c < config.cols && state.board[r][c] === player) {
                cells.push({r, c});
            } else {
                break;
            }
        }

        // Check in negative direction
        for (let i = 1; i < config.winLength; i++) {
            const r = row - dr * i;
            const c = col - dc * i;
            if (r >= 0 && r < config.rows && c >= 0 && c < config.cols && state.board[r][c] === player) {
                cells.push({r, c});
            } else {
                break;
            }
        }

        if (cells.length >= config.winLength) {
            return cells;
        }
    }

    return null;
}

function isBoardFull() {
    for (let c = 0; c < config.cols; c++) {
        if (state.board[0][c] === 0) return false;
    }
    return true;
}

function clearTurnTimers() {
    clearTimeout(state.timers.turn);
    clearTimeout(state.timers.cpu);
}

function queueComputer() {
    clearTimeout(state.timers.cpu);
    state.timers.cpu = setTimeout(computerMove, 800);
}

function endTurn() {
    clearTurnTimers();
    state.turn = -state.turn;
    state.scanIndex = -1;
    updateGameScanItems();
    renderBoard();
    const {r,c} = state.lastMove;
    const piece = document.getElementById('piece-'+r+'-'+c);
    if (!reducedMotion()) {
        piece.style.setProperty('--distance', -((r+1) * 100 / .89) + '%');
        piece.classList.add('dropping');
    }
    state.timers.turn = setTimeout(() => {
        if (state.mode !== 'game') return;
        if (state.gameMode === 'single' && state.turn === -1) {
            speak("Computer's turn.");
            queueComputer();
        } else if (!window.classicChoice?.getState().id) {
            speak(state.turn === 1 ? "Player 1's turn." : "Player 2's turn.");
        }
    }, 300);
}

function computerMove() {
    if (state.mode!=='game' || state.gameMode!=='single' || state.turn!==-1) return;
    // Simple AI: Try to win, block opponent wins, or pick best strategic move
    const validCols = [];
    for (let c = 0; c < config.cols; c++) {
        if (state.board[0][c] === 0) validCols.push(c);
    }

    if (validCols.length === 0) return;

    // Try to win
    for (const col of validCols) {
        const row = getDropRow(col);
        if (row !== -1) {
            state.board[row][col] = -1;
            if (checkWin(row, col)) {
                state.board[row][col] = 0;
                dropPiece(col);
                return;
            }
            state.board[row][col] = 0;
        }
    }

    // Block opponent win
    for (const col of validCols) {
        const row = getDropRow(col);
        if (row !== -1) {
            state.board[row][col] = 1;
            if (checkWin(row, col)) {
                state.board[row][col] = 0;
                dropPiece(col);
                return;
            }
            state.board[row][col] = 0;
        }
    }

    // Prefer center columns
    const centerPref = [3, 2, 4, 1, 5, 0, 6];
    for (const col of centerPref) {
        if (validCols.includes(col)) {
            dropPiece(col);
            return;
        }
    }

    // Random fallback
    const randomCol = validCols[Math.floor(Math.random() * validCols.length)];
    dropPiece(randomCol);
}

function getDropRow(col) {
    for (let r = config.rows - 1; r >= 0; r--) {
        if (state.board[r][col] === 0) return r;
    }
    return -1;
}

function gameOver(msg) {
    clearTurnTimers();
    state.mode = 'gameover';
    state.result = msg;
    state.gameoverIndex = -1;
    document.getElementById('pause-button-icon').style.display = 'none';
    document.getElementById('turn-indicator').textContent = msg;
    updateGameHighlights();
    renderMenu('gameover', menus.gameover, 'pause-overlay');
    if (settings.experience === 'immersive' && !reducedMotion() && state.winningCells.length) {
        Boardwalk.celebrate(document.getElementById('game-board-container'));
    }
    playSound('win');
    speak('Game over. ' + msg);
}

// --- Input Handling & Scanning ---

function setupInput() {
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    // scan-access.js cancels filtered inputs. They must never trigger a move.
}

function handleKeyDown(e) {
    if (e.repeat) return;

    if (e.code === 'Space') {
        if (!state.input.spaceHeld && !state.timers.space && !state.timers.spaceRepeat) {
            state.input.spaceHeld = true;
            state.input.spaceTime = Date.now();
            state.timers.space = setTimeout(() => {
                startBackwardScanLoop();
                state.timers.space = null;
            }, config.longPress);
        }
    }
    else if (e.code === 'Enter') {
        if (!state.input.enterHeld && !state.timers.enter) {
            state.input.enterHeld = true;
            state.input.enterTime = Date.now();
            state.timers.enter = setTimeout(() => {
                state.timers.enter = null;
                // Pause is a scan stop in play, so a long Enter there just selects on release
                if (state.mode !== 'game') state.input.enterLongTriggered = true;
            }, config.enterLongPress);
        }
    }
}

function handleKeyUp(e) {
    if ((e.code==='Space' && !state.input.spaceHeld) || (e.code==='Enter' && !state.input.enterHeld)) return;
    if (e.code === 'Space') {
        clearTimeout(state.timers.space);
        state.timers.space = null;

        const wasBackwardScanning = state.timers.spaceRepeat !== null;
        if (state.timers.spaceRepeat) {
            clearInterval(state.timers.spaceRepeat);
            state.timers.spaceRepeat = null;
        }

        if (!wasBackwardScanning) {
            scanNext();
        }
        state.input.spaceHeld = false;
    }
    else if (e.code === 'Enter') {
        if (state.timers.enter) {
            clearTimeout(state.timers.enter);
            state.timers.enter = null;
        }

        if (!state.input.enterLongTriggered) {
            selectCurrentItem();
        }
        state.input.enterLongTriggered = false;
        state.input.enterHeld = false;
    }
}

function scanNext() {
    playSound('scan');

    if (state.mode === 'game') {
        if (state.scanItems.length === 0) return;
        state.scanIndex = (state.scanIndex + 1) % state.scanItems.length;
        updateGameHighlights();
        announceCurrentGameItem();
    } else {
        const menuLen = state.scanItems.length;
        if (state.mode === 'menu') {
            state.menuIndex = (state.menuIndex + 1) % menuLen;
        } else if (state.mode === 'pause') {
            state.pauseIndex = (state.pauseIndex + 1) % menuLen;
        }
        updateHighlights();
        announceCurrentMenuItem();
    }
    resetAutoScan();
}

function scanPrev() {
    playSound('scan');

    if (state.mode === 'game') {
        if (state.scanItems.length === 0) return;
        state.scanIndex = (state.scanIndex - 1 + state.scanItems.length) % state.scanItems.length;
        updateGameHighlights();
        announceCurrentGameItem();
    } else {
        const menuLen = state.scanItems.length;
        if (state.mode === 'menu') {
            state.menuIndex = state.menuIndex < 0 ? menuLen - 1 : (state.menuIndex - 1 + menuLen) % menuLen;
        } else if (state.mode === 'pause') {
            state.pauseIndex = state.pauseIndex < 0 ? menuLen - 1 : (state.pauseIndex - 1 + menuLen) % menuLen;
        }
        updateHighlights();
        announceCurrentMenuItem();
    }
}

function startBackwardScanLoop() {
    scanPrev();
    const interval = window.NarbeScanManager ? window.NarbeScanManager.getScanInterval() : config.scanSpeeds[settings.scanSpeedIndex].val;

    state.timers.spaceRepeat = setInterval(() => {
        scanPrev();
    }, interval);
}

function selectCurrentItem() {
    if (state.mode === 'game') {
        if (state.scanItems.length === 0 || state.scanIndex < 0) return;
        const item = state.scanItems[state.scanIndex];
        if (item.type === 'column') {
            playSound('select');
            handleColumnClick(item.col);
        }
    } else {
        let item;
        if (state.mode === 'menu') {
            if (state.menuIndex < 0) return;
            item = menus[state.menuState][state.menuIndex];
        } else if (state.mode === 'pause') {
            if (state.pauseIndex < 0) return;
            const m = state.pauseMenuState === 'main' ? menus.pause : menus.pauseSettings;
            item = m[state.pauseIndex];
        } else if (state.mode === 'gameover') item = menus.gameover[state.gameoverIndex];

        if (item && item.action) {
            playSound('select');
            item.action();
        }
    }
}

// --- Highlighting UI ---

function updateHighlights() {
    document.querySelectorAll('.menu-button.highlight').forEach(b=>b.classList.remove('highlight'));
    const parent = state.mode === 'menu' ? 'menu-container' : 'pause-overlay';
    const index = state.mode === 'menu' ? state.menuIndex :
        state.mode === 'gameover' ? state.gameoverIndex : state.pauseIndex;
    const target = document.getElementById('btn-' + parent + '-' + index);
    if (target) {
        target.classList.add('highlight');
        target.scrollIntoView({block:'nearest'});
    }
}

function updateGameHighlights() {
    // Clear old highlights on arrows
    document.querySelectorAll('.column-arrow').forEach(a => {
        a.classList.remove('highlight-outline', 'highlight-full');
        a.style.boxShadow = '';
        a.style.backgroundColor = '';
    });

    // Clear old preview pieces and target cells
    document.querySelectorAll('.piece.preview').forEach(p => p.remove());
    document.querySelectorAll('.cell.preview-target').forEach(c => c.classList.remove('preview-target'));

    // Update disabled state
    for (let c = 0; c < config.cols; c++) {
        const arrow = document.getElementById(`arrow-${c}`);
        if (arrow) {
            if (state.board[0][c] !== 0) {
                arrow.classList.add('disabled');
            } else {
                arrow.classList.remove('disabled');
            }
        }
    }

    if (state.mode !== 'game' || (state.gameMode==='single' && state.turn === -1)) return;
    if (state.scanItems.length === 0) return;
    if (state.scanIndex < 0 || state.scanIndex >= state.scanItems.length) return;

    const item = state.scanItems[state.scanIndex];
    if (item.type === 'column') {
        const color = highlightColors[settings.highlightColorIndex];

        // Highlight the arrow
        const arrow = document.getElementById(`arrow-${item.col}`);
        if (arrow) {
            if (settings.highlightStyle === 'full') {
                arrow.classList.add('highlight-full');
                arrow.style.backgroundColor = color;
            } else {
                arrow.classList.add('highlight-outline');
                arrow.style.boxShadow = `inset 0 0 0 6px ${color}, 0 0 20px ${color}`;
            }
        }

        // Show preview piece where it will land
        const targetRow = getDropRow(item.col);
        if (targetRow !== -1) {
            const cell = document.getElementById(`cell-${targetRow}-${item.col}`);
            if (cell) {
                cell.classList.add('preview-target');

                // Add preview piece
                const preview = document.createElement('div');
                preview.className = 'piece preview';
                const colorIndex = state.turn === 1 ? settings.p1ColorIndex : settings.p2ColorIndex;
                preview.dataset.player = state.turn === 1 ? '1' : '2';
                preview.style.color = playerColors[colorIndex].hex; // For box-shadow currentColor
                cell.appendChild(preview);
            }
        }
    }
}

// --- TTS & Autoscan ---

// Help, as in every hub game: "I need help" on the speaker chosen in Hub Settings
// (Speaker Mode), otherwise in the hub voice, even with TTS off. The pause menu stays open.
function callForHelp() {
    const say = () => {
        if (window.NarbeVoiceManager) return window.NarbeVoiceManager.speak('I need help', { force: true });
        if ('speechSynthesis' in window) {
            speechSynthesis.cancel();
            speechSynthesis.speak(new SpeechSynthesisUtterance('I need help'));
        }
        return null;
    };
    return window.NarbeCommunicationSpeech ? window.NarbeCommunicationSpeech.help(say) : say();
}

function speak(text) {
    if (window.NarbeVoiceManager) {
        return window.NarbeVoiceManager.speak(text);
    } else if (settings.tts && 'speechSynthesis' in window) {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        speechSynthesis.speak(u);
    }
}

function announceCurrentMenuItem() {
    let item;
    if (state.mode === 'menu') item = menus[state.menuState][state.menuIndex];
    else if (state.mode === 'pause') {
        const m = state.pauseMenuState === 'main' ? menus.pause : menus.pauseSettings;
        item = m[state.pauseIndex];
    }

    if (item) {
        let t = typeof item.text === 'function' ? item.text() : item.text;
        t = t.replace(/<[^>]*>?/gm, '');
        speak(t);
    }
}

function announceCurrentGameItem() {
    if (state.scanItems.length === 0) return;
    const item = state.scanItems[state.scanIndex];
    if (item && item.text) {
        speak(item.text);
    }
}

function startAutoScan() {
    resetAutoScan();
}

function resetAutoScan() {
    if (state.timers.autoScan) clearInterval(state.timers.autoScan);

    const isAuto = (typeof window.NarbeScanManager !== 'undefined') ? window.NarbeScanManager.getSettings().autoScan : settings.autoScan;

    if (isAuto) {
        const interval = (typeof window.NarbeScanManager !== 'undefined') ? window.NarbeScanManager.getScanInterval() : config.scanSpeeds[settings.scanSpeedIndex].val;
        if (interval > 0) {
            state.timers.autoScan = setInterval(() => {
                scanNext();
            }, interval);
        }
    }
}

const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
function reducedMotion() {
    return settings.motion === 'reduced' || (settings.motion === 'system' && systemMotion.matches);
}
systemMotion.addEventListener('change',applyTheme);
function applyTheme() {
    Boardwalk.setTheme(settings.themeIndex);
    const root = document.body;
    root.dataset.experience = settings.experience;
    root.dataset.highlight = settings.highlightStyle;
    root.classList.toggle('contrast',settings.highContrast);
    root.classList.toggle('reduced',reducedMotion());
    root.style.setProperty('--focus',highlightColors[settings.highlightColorIndex]);
    root.style.setProperty('--p1',playerColors[settings.p1ColorIndex].hex);
    root.style.setProperty('--p2',playerColors[settings.p2ColorIndex].hex);
    // Keep the symbols legible when a player selects a darker custom chip.
    const mark = index => [0,2,4].includes(index) ? '#fff8ef' : '#130e25';
    root.style.setProperty('--stamp1',mark(settings.p1ColorIndex));
    root.style.setProperty('--stamp2',mark(settings.p2ColorIndex));
}
