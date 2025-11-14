(function () {
  'use strict';

  const canvas = document.getElementById('game');
  const overlay = document.getElementById('overlay');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const speedSelect = document.getElementById('speed');
  const btnStart = document.getElementById('btn-start');
  const btnPause = document.getElementById('btn-pause');
  const btnReset = document.getElementById('btn-reset');

  const ctx = canvas.getContext('2d');

  // Device pixel ratio for crisp rendering on HiDPI
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  function fitCanvasToCssSize() {
    const rect = canvas.getBoundingClientRect();
    const w = Math.floor(rect.width);
    const h = Math.floor(rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fitCanvasToCssSize();
  addEventListener('resize', fitCanvasToCssSize);

  // Game configuration
  const cellSize = 20; // px
  let cols = Math.floor(canvas.clientWidth / cellSize);
  let rows = Math.floor(canvas.clientHeight / cellSize);

  function recomputeGrid() {
    cols = Math.max(10, Math.floor(canvas.clientWidth / cellSize));
    rows = Math.max(10, Math.floor(canvas.clientHeight / cellSize));
  }

  // Helpers
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const eq = (a, b) => a.x === b.x && a.y === b.y;

  // Colors
  const color = {
    snake: '#00c16a',
    snakeHead: '#2dd4bf',
    food: '#ef4444',
    text: '#e8f1f2',
    shadow: 'rgba(0,0,0,.35)'
  };

  // State
  let snake = [];
  let direction = { x: 1, y: 0 };
  let nextDirection = { x: 1, y: 0 };
  let food = null;
  let score = 0;
  let best = Number(localStorage.getItem('snake-best') || '0') || 0;
  bestEl.textContent = String(best);
  let isRunning = false;
  let isPaused = false;
  let isGameOver = false;

  // Timing
  let lastTimestamp = 0;
  let tickIntervalMs = 1000 / Number(speedSelect.value);
  let accumulator = 0;

  function setSpeedFromSelect() {
    tickIntervalMs = 1000 / Number(speedSelect.value);
  }

  // Init
  function newGame() {
    recomputeGrid();
    const startLen = 4;
    const startX = Math.floor(cols / 3);
    const startY = Math.floor(rows / 2);
    snake = Array.from({ length: startLen }, (_, i) => ({ x: startX - i, y: startY }));
    direction = { x: 1, y: 0 };
    nextDirection = { x: 1, y: 0 };
    score = 0;
    isGameOver = false;
    scoreEl.textContent = '0';
    placeFood();
    draw();
    showOverlay('Ready', 'Press Start or any arrow key');
  }

  function placeFood() {
    while (true) {
      const p = { x: randInt(0, cols - 1), y: randInt(0, rows - 1) };
      if (!snake.some(s => eq(s, p))) {
        food = p;
        return;
      }
    }
  }

  function showOverlay(title, desc) {
    overlay.innerHTML = `<div class="overlay__box"><h2 class="overlay__title">${title}</h2><p class="overlay__desc">${desc}</p></div>`;
    overlay.classList.remove('hidden');
  }
  function hideOverlay() { overlay.classList.add('hidden'); }

  // Game loop
  function update(dt) {
    if (!isRunning || isPaused || isGameOver) return;

    accumulator += dt;
    while (accumulator >= tickIntervalMs) {
      accumulator -= tickIntervalMs;
      step();
    }
  }

  function step() {
    direction = validateTurn(direction, nextDirection);
    const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };

    // Wall collision
    if (head.x < 0 || head.y < 0 || head.x >= cols || head.y >= rows) {
      return gameOver();
    }
    // Self collision
    if (snake.some(s => eq(s, head))) {
      return gameOver();
    }

    // Move
    snake.unshift(head);

    // Food
    if (eq(head, food)) {
      score += 10;
      scoreEl.textContent = String(score);
      placeFood();
    } else {
      snake.pop();
    }
  }

  function validateTurn(current, desired) {
    // prevent reversing into self
    if (current.x + desired.x === 0 && current.y + desired.y === 0) return current;
    return desired;
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw food
    drawCell(food.x, food.y, color.food);

    // Draw snake body
    for (let i = snake.length - 1; i >= 1; i--) {
      const s = snake[i];
      drawCell(s.x, s.y, color.snake);
    }
    // Draw head with highlight
    const head = snake[0];
    drawCell(head.x, head.y, color.snakeHead);

    // Score shadow text for flair
    ctx.save();
    ctx.fillStyle = color.shadow;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`Score ${score}`, 8, 20);
    ctx.restore();
  }

  function drawCell(cx, cy, fill) {
    const x = cx * cellSize, y = cy * cellSize, r = 4;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + cellSize, y, x + cellSize, y + cellSize, r);
    ctx.arcTo(x + cellSize, y + cellSize, x, y + cellSize, r);
    ctx.arcTo(x, y + cellSize, x, y, r);
    ctx.arcTo(x, y, x + cellSize, y, r);
    ctx.closePath();
    ctx.fill();
  }

  function loop(ts) {
    if (!lastTimestamp) lastTimestamp = ts;
    const dt = ts - lastTimestamp;
    lastTimestamp = ts;

    update(dt);
    draw();

    requestAnimationFrame(loop);
  }

  // Controls
  function setDirectionFromKey(key) {
    if (key === 'ArrowUp' || key === 'w' || key === 'W') nextDirection = { x: 0, y: -1 };
    else if (key === 'ArrowDown' || key === 's' || key === 'S') nextDirection = { x: 0, y: 1 };
    else if (key === 'ArrowLeft' || key === 'a' || key === 'A') nextDirection = { x: -1, y: 0 };
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') nextDirection = { x: 1, y: 0 };
  }

  document.addEventListener('keydown', (e) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','W','a','A','s','S'].includes(e.key)) {
      e.preventDefault();
      if (!isRunning && !isGameOver) start();
      setDirectionFromKey(e.key);
    }
    if (e.key === 'p' || e.key === 'P') togglePause();
    if (e.key === 'r' || e.key === 'R') reset();
    if ((e.key === 'Enter' || e.key === ' ') && isGameOver) reset();
  }, { passive: false });

  // Mobile buttons
  for (const btn of document.querySelectorAll('.pad')) {
    btn.addEventListener('click', () => {
      const dir = btn.getAttribute('data-dir');
      if (!isRunning && !isGameOver) start();
      if (dir === 'up') nextDirection = { x: 0, y: -1 };
      if (dir === 'down') nextDirection = { x: 0, y: 1 };
      if (dir === 'left') nextDirection = { x: -1, y: 0 };
      if (dir === 'right') nextDirection = { x: 1, y: 0 };
    });
  }

  // Buttons
  btnStart.addEventListener('click', start);
  btnPause.addEventListener('click', togglePause);
  btnReset.addEventListener('click', reset);
  speedSelect.addEventListener('change', () => {
    setSpeedFromSelect();
  });

  function start() {
    if (isGameOver) return;
    isRunning = true;
    isPaused = false;
    hideOverlay();
  }

  function togglePause() {
    if (!isRunning || isGameOver) return;
    isPaused = !isPaused;
    if (isPaused) {
      showOverlay('Paused', 'Press P or Start to resume');
    } else {
      hideOverlay();
    }
  }

  function reset() {
    isRunning = false;
    isPaused = false;
    newGame();
  }

  function gameOver() {
    isGameOver = true;
    isRunning = false;
    if (score > best) {
      best = score;
      localStorage.setItem('snake-best', String(best));
      bestEl.textContent = String(best);
    }
    showOverlay('Game over', 'Press Enter or R to restart');
  }

  // Start up
  newGame();
  setSpeedFromSelect();
  requestAnimationFrame(loop);
})();
