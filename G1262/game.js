(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const startBtn = document.getElementById("start-btn");
  const startOverlay = document.getElementById("start-overlay");
  const statusBadge = document.getElementById("status-badge");
  const timeValue = document.getElementById("time-value");
  const cycleValue = document.getElementById("cycle-value");
  const hullValue = document.getElementById("hull-value");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;

  const state = {
    running: false,
    gameOver: false,
    elapsed: 0,
    activations: 0,
    hull: 100,
    lastTime: 0,
    rafId: null,
    bubbles: [],
    bladders: [],
    hearths: [],
    conveyors: [],
    ballasts: [],
    sparks: []
  };

  function resetWorld() {
    state.elapsed = 0;
    state.activations = 0;
    state.hull = 100;
    state.gameOver = false;
    state.sparks = [];

    state.hearths = [
      { id: 0, x: 200, y: 120, temp: 78, target: 60, radius: 42 },
      { id: 1, x: 480, y: 120, temp: 82, target: 60, radius: 42 },
      { id: 2, x: 760, y: 120, temp: 75, target: 60, radius: 42 }
    ];

    state.bladders = [
      { id: 0, x: 200, y: 420, radius: 38, compression: 0, cooldown: 0, hearthIds: [0, 1] },
      { id: 1, x: 480, y: 420, radius: 38, compression: 0, cooldown: 0, hearthIds: [0, 1, 2] },
      { id: 2, x: 760, y: 420, radius: 38, compression: 0, cooldown: 0, hearthIds: [1, 2] }
    ];

    state.conveyors = [
      { id: 0, x: 110, y: 270, w: 320, h: 28, dir: 1, speed: 95 },
      { id: 1, x: 530, y: 270, w: 320, h: 28, dir: -1, speed: 95 }
    ];

    state.ballasts = [
      { conveyorId: 0, x: 190, y: 270, radius: 16, hitCooldown: 0 },
      { conveyorId: 1, x: 740, y: 270, radius: 16, hitCooldown: 0 }
    ];

    state.bubbles = Array.from({ length: 18 }, () => ({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      r: 2 + Math.random() * 4,
      vy: 14 + Math.random() * 24
    }));

    updateHud();
  }

  function updateHud() {
    timeValue.textContent = `${state.elapsed.toFixed(1)}s`;
    cycleValue.textContent = `${state.activations % 3} / 3`;
    hullValue.textContent = `${Math.max(0, Math.round(state.hull))}%`;

    if (state.gameOver) {
      statusBadge.textContent = "HULL BREACH";
      statusBadge.className = "badge gameover";
    } else if (state.running) {
      statusBadge.textContent = "ACTIVE";
      statusBadge.className = "badge active";
    } else {
      statusBadge.textContent = "STANDBY";
      statusBadge.className = "badge";
    }
  }

  function spawnSparks(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 90;
      state.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color
      });
    }
  }

  function activateBladder(bladder) {
    if (!state.running || state.gameOver || bladder.cooldown > 0) return;

    bladder.compression = 1;
    bladder.cooldown = 0.25;
    state.activations += 1;

    bladder.hearthIds.forEach((hId, idx) => {
      const hearth = state.hearths[hId];
      const boost = idx === 0 ? 18 : 10;
      hearth.temp = Math.min(100, hearth.temp + boost);
      spawnSparks(hearth.x, hearth.y, "#ffb347", 8);
    });

    if (state.activations % 3 === 0) {
      state.conveyors.forEach((conv) => {
        conv.dir *= -1;
      });
      spawnSparks(WIDTH / 2, 270, "#7de2ff", 14);
    }

    updateHud();
  }

  function update(dt) {
    state.elapsed += dt;

    state.bubbles.forEach((b) => {
      b.y -= b.vy * dt;
      if (b.y < -10) {
        b.y = HEIGHT + 10;
        b.x = Math.random() * WIDTH;
      }
    });

    state.bladders.forEach((bl) => {
      if (bl.cooldown > 0) bl.cooldown = Math.max(0, bl.cooldown - dt);
      if (bl.compression > 0) bl.compression = Math.max(0, bl.compression - dt * 3.2);
    });

    state.hearths.forEach((h) => {
      h.temp = Math.max(0, h.temp - dt * 4.2);
      if (h.temp < 25) {
        state.hull = Math.max(0, state.hull - dt * 6.5);
      }
    });

    state.ballasts.forEach((ballast) => {
      const conv = state.conveyors[ballast.conveyorId];
      ballast.x += conv.dir * conv.speed * dt;
      if (ballast.hitCooldown > 0) {
        ballast.hitCooldown = Math.max(0, ballast.hitCooldown - dt);
      }

      const minX = conv.x + ballast.radius;
      const maxX = conv.x + conv.w - ballast.radius;
      if (ballast.x <= minX || ballast.x >= maxX) {
        ballast.x = Math.max(minX, Math.min(maxX, ballast.x));
        if (ballast.hitCooldown <= 0) {
          state.hull = Math.max(0, state.hull - 8);
          ballast.hitCooldown = 0.8;
          spawnSparks(ballast.x, ballast.y, "#ff6b6b", 10);
        }
        conv.dir *= -1;
      }
    });

    state.sparks = state.sparks.filter((s) => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      return s.life > 0;
    });

    if (state.hull <= 0) {
      state.hull = 0;
      state.running = false;
      state.gameOver = true;
      startBtn.textContent = "Restart";
      startOverlay.classList.remove("hidden");
    }

    updateHud();
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    grad.addColorStop(0, "#091c2b");
    grad.addColorStop(1, "#050f18");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Sunken galleon ribs
    ctx.strokeStyle = "rgba(74, 122, 156, 0.16)";
    ctx.lineWidth = 4;
    for (let x = 80; x < WIDTH; x += 160) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - 20, HEIGHT);
      ctx.stroke();
    }

    // Rising underwater bubbles
    ctx.fillStyle = "rgba(158, 220, 255, 0.22)";
    state.bubbles.forEach((b) => {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawRiggingPipes() {
    ctx.lineWidth = 5;
    state.bladders.forEach((bl) => {
      bl.hearthIds.forEach((hId) => {
        const h = state.hearths[hId];
        ctx.strokeStyle = bl.compression > 0.1 ? "#f4b95a" : "#2b5573";
        ctx.beginPath();
        ctx.moveTo(bl.x, bl.y - bl.radius);
        ctx.lineTo(h.x, h.y + h.radius);
        ctx.stroke();
      });
    });
  }

  function drawConveyors() {
    state.conveyors.forEach((conv) => {
      ctx.fillStyle = "#162e40";
      ctx.strokeStyle = "#3c6c8f";
      ctx.lineWidth = 2;
      ctx.fillRect(conv.x, conv.y - conv.h / 2, conv.w, conv.h);
      ctx.strokeRect(conv.x, conv.y - conv.h / 2, conv.w, conv.h);

      ctx.fillStyle = "#7de2ff";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const arrow = conv.dir > 0 ? ">>>" : "<<<";
      ctx.fillText(arrow, conv.x + conv.w / 2, conv.y);
    });
  }

  function drawBallasts() {
    state.ballasts.forEach((b) => {
      ctx.fillStyle = b.hitCooldown > 0 ? "#ff6b6b" : "#5e6d7a";
      ctx.strokeStyle = "#cfd8df";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  function drawHearths() {
    state.hearths.forEach((h, idx) => {
      const ratio = h.temp / 100;
      const glow = h.temp > 45 ? "#ff9838" : "#4b7999";

      ctx.fillStyle = "#122636";
      ctx.strokeStyle = glow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = h.temp < 30 ? "#ff6b6b" : "#f4d38c";
      ctx.font = "bold 15px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${Math.round(h.temp)}°`, h.x, h.y + 5);

      ctx.fillStyle = "#8eb2cc";
      ctx.font = "11px sans-serif";
      ctx.fillText(`HEARTH ${idx + 1}`, h.x, h.y - h.radius - 10);

      // Temp bar
      ctx.fillStyle = "#0b1721";
      ctx.fillRect(h.x - 32, h.y + h.radius + 10, 64, 7);
      ctx.fillStyle = h.temp < 30 ? "#ff5c5c" : "#f4a442";
      ctx.fillRect(h.x - 32, h.y + h.radius + 10, 64 * ratio, 7);
    });
  }

  function drawBladders() {
    state.bladders.forEach((bl, idx) => {
      const scaleY = 1 - bl.compression * 0.28;
      ctx.save();
      ctx.translate(bl.x, bl.y);
      ctx.scale(1 + bl.compression * 0.14, scaleY);

      ctx.fillStyle = bl.compression > 0.1 ? "#d48b35" : "#2e6b8a";
      ctx.strokeStyle = "#89c9e8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, bl.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#e6dfd3";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`BELLOWS ${idx + 1}`, bl.x, bl.y + bl.radius + 18);
    });
  }

  function drawSparks() {
    state.sparks.forEach((s) => {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function render() {
    drawBackground();
    drawRiggingPipes();
    drawConveyors();
    drawBallasts();
    drawHearths();
    drawBladders();
    drawSparks();
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000);
    state.lastTime = timestamp;

    if (state.running && !state.gameOver) {
      update(dt);
    }
    render();
    state.rafId = requestAnimationFrame(loop);
  }

  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const scaleY = HEIGHT / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    state.bladders.forEach((bl) => {
      const dx = x - bl.x;
      const dy = y - bl.y;
      if (dx * dx + dy * dy <= bl.radius * bl.radius) {
        activateBladder(bl);
      }
    });
  });

  startBtn.addEventListener("click", () => {
    resetWorld();
    state.running = true;
    state.lastTime = performance.now();
    startOverlay.classList.add("hidden");
    updateHud();
  });

  resetWorld();
  state.rafId = requestAnimationFrame(loop);
})();
