const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Canvas scaling for high-res look
const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;
canvas.width = GAME_WIDTH;
canvas.height = GAME_HEIGHT;

// --- DOM Elements ---
const overlays = {
    start: document.getElementById('overlay-start'),
    gameover: document.getElementById('overlay-gameover'),
    victory: document.getElementById('overlay-victory')
};
const huds = {
    player: document.getElementById('hud-player'),
    boss: document.getElementById('hud-boss')
};
const healthFills = {
    player: document.getElementById('player-health-fill'),
    boss: document.getElementById('boss-health-fill')
};
const btnStart = document.getElementById('btn-start');
const btnRestartFail = document.getElementById('btn-restart-fail');
const btnRestartWin = document.getElementById('btn-restart-win');
const gameContainer = document.getElementById('game-container');

// --- Audio System ---
class AudioController {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }

    resume() {
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    playTone(freq, type, duration, vol = 0.1, slideTo = null) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        if (slideTo) {
            osc.frequency.exponentialRampToValueAtTime(slideTo, this.ctx.currentTime + duration);
        }
        
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playNoise(duration, vol = 0.1) {
        if (!this.ctx) return;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        
        noise.connect(gain);
        gain.connect(this.ctx.destination);
        noise.start();
    }

    playJump() { this.playTone(400, 'square', 0.1, 0.05, 600); }
    playFlip() { this.playNoise(0.3, 0.08); } // Whoosh
    playShoot() { this.playTone(800, 'sine', 0.1, 0.05, 200); }
    playHit() { this.playNoise(0.2, 0.1); this.playTone(100, 'sawtooth', 0.1, 0.1); }
    playBossCharge() { this.playTone(200, 'sawtooth', 0.8, 0.1, 800); }
    playExplosion() { this.playNoise(1.5, 0.3); this.playTone(50, 'square', 1.0, 0.2, 10); }
}

const audio = new AudioController();

// --- Input System ---
const keys = { right: false, left: false, up: false, down: false, space: false, shoot: false };
let spacePressed = false;
let shootPressed = false;

window.addEventListener('keydown', e => {
    if (e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'ArrowUp') keys.up = true;
    if (e.code === 'ArrowDown') keys.down = true;
    
    if (e.code === 'Space') {
        if (!spacePressed) {
            keys.space = true; // One-shot trigger
            spacePressed = true;
        } else {
            keys.space = false;
        }
    }
    
    if (e.code === 'Enter' || e.code === 'KeyZ') {
        if (!shootPressed) {
            keys.shoot = true;
            shootPressed = true;
        } else {
            keys.shoot = false;
        }
    }
});

window.addEventListener('keyup', e => {
    if (e.code === 'ArrowRight') keys.right = false;
    if (e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'ArrowUp') keys.up = false;
    if (e.code === 'ArrowDown') keys.down = false;
    if (e.code === 'Space') spacePressed = false;
    if (e.code === 'Enter' || e.code === 'KeyZ') shootPressed = false;
});

// --- Constants ---
const GRAVITY_MAGNITUDE = 1200; // px/s^2
const MOVE_SPEED = 300;
const JUMP_SPEED = 500;
const MAX_FALL_SPEED = 800;

// --- Game State ---
let gameState = 'START'; // START, PLAYING, GAMEOVER, VICTORY
let lastTime = 0;
let camera = { x: 0, y: 0 };

// Game Objects
let player;
let platforms = [];
let enemies = [];
let projectiles = [];
let particles = [];
let roachBoss = null;

// --- Classes ---

class Entity {
    constructor(x, y, w, h) {
        this.x = x;
        this.y = y;
        this.width = w;
        this.height = h;
        this.vx = 0;
        this.vy = 0;
        this.color = '#fff';
    }
    
    draw(ctx, camX, camY) {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - camX, this.y - camY, this.width, this.height);
    }
}

class Player extends Entity {
    constructor(x, y, charType) {
        super(x, y, 30, 40);
        this.charType = charType;
        this.color = charType === 'boy' ? '#3b82f6' : '#ec4899';
        this.gravityDir = 1; // 1 = down, -1 = up
        this.isGrounded = false;
        this.facingDir = 1; // 1 = right, -1 = left
        this.hp = 100;
        this.maxHp = 100;
        this.invincibleTimer = 0;
        this.blinkState = false;
    }

    update(dt) {
        // Invincibility
        if (this.invincibleTimer > 0) {
            this.invincibleTimer -= dt;
            this.blinkState = Math.floor(this.invincibleTimer * 10) % 2 === 0;
        } else {
            this.blinkState = false;
        }

        // Horizontal input
        if (keys.right) {
            this.vx = MOVE_SPEED;
            this.facingDir = 1;
        } else if (keys.left) {
            this.vx = -MOVE_SPEED;
            this.facingDir = -1;
        } else {
            this.vx = 0;
        }

        // Apply Gravity
        this.vy += GRAVITY_MAGNITUDE * this.gravityDir * dt;
        if (Math.abs(this.vy) > MAX_FALL_SPEED) {
            this.vy = MAX_FALL_SPEED * Math.sign(this.vy);
        }

        // Gravity Flip (Space)
        if (keys.space && this.isGrounded) {
            this.gravityDir *= -1;
            this.isGrounded = false;
            audio.playFlip();
            keys.space = false;
        }

        // Jump (Up)
        if (keys.up && this.isGrounded) {
            this.vy = -JUMP_SPEED * this.gravityDir;
            this.isGrounded = false;
            audio.playJump();
        }

        // Shoot
        if (keys.shoot) {
            shootProjectile(this.x + this.width/2, this.y + this.height/2, this.facingDir);
            keys.shoot = false;
        }

        this.moveX(dt);
        this.moveY(dt);

        // Die if fallen off world
        if (this.y > 2000 || this.y < -1000) {
            this.takeDamage(100);
        }
    }

    moveX(dt) {
        this.x += this.vx * dt;
        for (let p of platforms) {
            if (checkCollision(this, p)) {
                if (this.vx > 0) {
                    this.x = p.x - this.width;
                } else if (this.vx < 0) {
                    this.x = p.x + p.width;
                }
                this.vx = 0;
            }
        }
        // Boundaries
        if (this.x < 0) this.x = 0;
        if (this.x > 4800 - this.width) this.x = 4800 - this.width; // Level bounds
    }

    moveY(dt) {
        this.isGrounded = false;
        this.y += this.vy * dt;
        for (let p of platforms) {
            if (checkCollision(this, p)) {
                if (this.vy > 0) { // falling down
                    this.y = p.y - this.height;
                    if (this.gravityDir === 1) this.isGrounded = true;
                } else if (this.vy < 0) { // falling up
                    this.y = p.y + p.height;
                    if (this.gravityDir === -1) this.isGrounded = true;
                }
                this.vy = 0;
            }
        }
    }

    takeDamage(amount) {
        if (this.invincibleTimer <= 0) {
            this.hp -= amount;
            if (this.hp < 0) this.hp = 0;
            this.invincibleTimer = 1.0;
            audio.playHit();
            triggerScreenShake('shake-small');
            updateHUD();
            
            // Knockback
            this.vy = -300 * this.gravityDir;
            this.vx = -200 * this.facingDir;
            
            if (this.hp === 0) {
                gameOver();
            }
        }
    }

    draw(ctx, camX, camY) {
        if (!this.blinkState) {
            super.draw(ctx, camX, camY);
            // Draw eyes to show direction
            ctx.fillStyle = '#1e293b';
            let eyeX = this.facingDir === 1 ? this.x + 20 : this.x + 5;
            let eyeY = this.gravityDir === 1 ? this.y + 10 : this.y + 25;
            ctx.fillRect(eyeX - camX, eyeY - camY, 5, 5);
        }
    }
}

class DustBunny extends Entity {
    constructor(x, y) {
        super(x, y, 30, 30);
        this.color = '#78350f'; // Brown
        this.vx = -100;
        this.hp = 10;
        this.active = true;
    }

    update(dt) {
        if (!this.active) return;
        
        // Gravity
        this.vy += GRAVITY_MAGNITUDE * dt;
        this.y += this.vy * dt;
        
        let grounded = false;
        for (let p of platforms) {
            if (checkCollision(this, p)) {
                if (this.vy > 0) {
                    this.y = p.y - this.height;
                    this.vy = 0;
                    grounded = true;
                }
            }
        }

        // Move horizontally
        this.x += this.vx * dt;
        let wallHit = false;
        for (let p of platforms) {
            if (checkCollision(this, p)) {
                if (this.vx > 0) this.x = p.x - this.width;
                else this.x = p.x + p.width;
                wallHit = true;
            }
        }
        
        // Edge detection (simple: reverse if we hit wall)
        if (wallHit) {
            this.vx *= -1;
        }

        // Player collision
        if (checkCollision(this, player)) {
            // Did player land on top?
            if (player.vy > 0 && player.y + player.height - player.vy*dt <= this.y + 5) {
                this.die();
                player.vy = -400 * player.gravityDir; // Bounce
                audio.playHit();
            } else {
                player.takeDamage(10);
            }
        }
    }

    die() {
        this.active = false;
        spawnParticles(this.x + 15, this.y + 15, this.color, 10);
    }
}

class RoachBoss extends Entity {
    constructor(x, y) {
        super(x, y, 100, 80);
        this.color = '#334155'; // Dark grey
        this.hp = 100;
        this.maxHp = 100;
        this.state = 'WALKING'; // WALKING, JUMPING, CHARGING
        this.stateTimer = 2.0;
        this.active = false; // Activates when player enters arena
    }

    update(dt) {
        if (!this.active) {
            // Check if player is near
            if (player.x > 3800) {
                this.active = true;
                document.getElementById('hud-boss').classList.remove('hidden');
                updateHUD();
            } else {
                return;
            }
        }

        if (this.hp <= 0) return;

        this.stateTimer -= dt;

        // Apply Gravity
        this.vy += GRAVITY_MAGNITUDE * dt;
        
        // State Machine
        if (this.stateTimer <= 0) {
            this.pickNextState();
        }

        if (this.state === 'WALKING') {
            this.color = '#334155';
            // Move slowly towards player
            if (player.x < this.x) this.vx = -100;
            else this.vx = 100;
        } else if (this.state === 'JUMPING') {
            this.color = '#475569';
        } else if (this.state === 'CHARGING') {
            this.color = '#ef4444'; // Turns Red
            // Dash towards player fast
            if (player.x < this.x && this.vx >= 0) this.vx = -400;
            else if (player.x > this.x && this.vx <= 0) this.vx = 400;
        }

        // Move Y
        this.y += this.vy * dt;
        let grounded = false;
        for (let p of platforms) {
            if (checkCollision(this, p)) {
                if (this.vy > 0) {
                    this.y = p.y - this.height;
                    this.vy = 0;
                    grounded = true;
                }
            }
        }

        // Move X
        this.x += this.vx * dt;
        for(let p of platforms) {
            if (checkCollision(this, p)) {
                if (this.vx > 0) this.x = p.x - this.width;
                else this.x = p.x + p.width;
                this.vx = 0;
            }
        }
        
        // Boundaries
        if (this.x < 3800) this.x = 3800;
        if (this.x > 4800 - this.width) this.x = 4800 - this.width;

        // Player collision
        if (checkCollision(this, player)) {
            if (player.vy > 0 && player.y + player.height - player.vy*dt <= this.y + 10) {
                // Player bounced on head
                this.takeDamage(10);
                player.vy = -600 * player.gravityDir; // Big bounce
            } else {
                player.takeDamage(20);
            }
        }
    }

    pickNextState() {
        const rand = Math.random();
        if (rand < 0.5) {
            this.state = 'WALKING';
            this.stateTimer = 2.0;
        } else if (rand < 0.8) {
            this.state = 'JUMPING';
            this.vy = -800; // Leap
            this.stateTimer = 1.5;
        } else {
            this.state = 'CHARGING';
            audio.playBossCharge();
            this.stateTimer = 1.0;
            this.vx = 0; // stop before charge
        }
    }

    takeDamage(amount) {
        this.hp -= amount;
        spawnParticles(this.x + this.width/2, this.y, '#ffffff', 15);
        audio.playHit();
        updateHUD();
        
        if (this.hp <= 0) {
            this.die();
        }
    }

    die() {
        spawnParticles(this.x + this.width/2, this.y + this.height/2, '#ef4444', 100);
        audio.playExplosion();
        triggerScreenShake('shake-heavy');
        this.hp = 0;
        victory();
    }
    
    draw(ctx, camX, camY) {
        if (this.hp <= 0 && this.active) return;
        super.draw(ctx, camX, camY);
        // Add some buggy details (legs, antennae)
        ctx.fillStyle = this.color;
        // Antennae
        ctx.fillRect(this.x + 10 - camX, this.y - 20 - camY, 5, 20);
        ctx.fillRect(this.x + 80 - camX, this.y - 20 - camY, 5, 20);
    }
}

class Projectile {
    constructor(x, y, dir) {
        this.x = x;
        this.y = y;
        this.radius = 5;
        this.vx = 600 * dir;
        this.color = '#10b981'; // Green bean
        this.active = true;
    }

    update(dt) {
        if (!this.active) return;
        this.x += this.vx * dt;

        // Wall collision
        for (let p of platforms) {
            if (this.x > p.x && this.x < p.x + p.width &&
                this.y > p.y && this.y < p.y + p.height) {
                this.active = false;
                spawnParticles(this.x, this.y, this.color, 3);
            }
        }

        // Enemy collision
        for (let e of enemies) {
            if (e.active &&
                this.x > e.x && this.x < e.x + e.width &&
                this.y > e.y && this.y < e.y + e.height) {
                e.die();
                this.active = false;
                break;
            }
        }

        // Boss collision
        if (roachBoss && roachBoss.active && roachBoss.hp > 0) {
            if (this.x > roachBoss.x && this.x < roachBoss.x + roachBoss.width &&
                this.y > roachBoss.y && this.y < roachBoss.y + roachBoss.height) {
                roachBoss.takeDamage(5); // Less damage than jumping
                this.active = false;
            }
        }
    }

    draw(ctx, camX, camY) {
        if (!this.active) return;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x - camX, this.y - camY, this.radius, 0, Math.PI * 2);
        ctx.fill();
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 400;
        this.vy = (Math.random() - 0.5) * 400;
        this.life = 1.0;
        this.color = color;
        this.size = Math.random() * 4 + 2;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life -= dt * 2;
    }

    draw(ctx, camX, camY) {
        if (this.life <= 0) return;
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - camX, this.y - camY, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}

// --- World Generation ---
function buildLevel() {
    platforms = [];
    enemies = [];
    projectiles = [];
    particles = [];
    
    // The Kitchen Counter (Main Ground)
    // Starting area
    platforms.push({ x: 0, y: 500, width: 1000, height: 200 });
    // Gap 1: 1000 - 1200
    platforms.push({ x: 1200, y: 400, width: 800, height: 300 }); // Elevated counter
    // Target platforms for gravity flipping
    platforms.push({ x: 800, y: 150, width: 200, height: 30 });
    platforms.push({ x: 1100, y: 100, width: 200, height: 30 });
    
    // Gap 2: 2000 - 2200
    platforms.push({ x: 2200, y: 550, width: 800, height: 150 });
    
    // Gap 3: 3000 - 3200
    platforms.push({ x: 3200, y: 500, width: 1600, height: 200 }); // Boss Arena is 3800-4800
    
    // Ceiling over Boss Arena
    platforms.push({ x: 3800, y: 0, width: 1000, height: 50 });
    // Wall end
    platforms.push({ x: 4800, y: 0, width: 50, height: 700 });

    // Spawn Enemies
    enemies.push(new DustBunny(600, 450));
    enemies.push(new DustBunny(1500, 350));
    enemies.push(new DustBunny(2500, 500));
    enemies.push(new DustBunny(3500, 450));

    // Spawn Boss
    roachBoss = new RoachBoss(4500, 400);
}

// --- Helpers ---
function checkCollision(r1, r2) {
    return r1.x < r2.x + r2.width &&
           r1.x + r1.width > r2.x &&
           r1.y < r2.y + r2.height &&
           r1.y + r1.height > r2.y;
}

function shootProjectile(x, y, dir) {
    audio.playShoot();
    projectiles.push(new Projectile(x, y, dir));
}

function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function triggerScreenShake(className) {
    gameContainer.classList.remove('shake-small', 'shake-heavy');
    void gameContainer.offsetWidth; // trigger reflow
    gameContainer.classList.add(className);
    setTimeout(() => {
        gameContainer.classList.remove(className);
    }, className === 'shake-heavy' ? 1000 : 300);
}

function updateHUD() {
    healthFills.player.style.width = `${(player.hp / player.maxHp) * 100}%`;
    if (roachBoss) {
        healthFills.boss.style.width = `${(roachBoss.hp / roachBoss.maxHp) * 100}%`;
    }
}

// --- Game Loop ---
function startGame() {
    const charSelect = document.querySelector('input[name="character"]:checked').value;
    audio.resume();
    
    buildLevel();
    player = new Player(100, 400, charSelect);
    
    // Hide UI
    Object.values(overlays).forEach(o => o.classList.add('hidden'));
    huds.player.classList.remove('hidden');
    huds.boss.classList.add('hidden'); // hidden until boss active
    
    updateHUD();
    gameState = 'PLAYING';
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function gameOver() {
    gameState = 'GAMEOVER';
    huds.player.classList.add('hidden');
    huds.boss.classList.add('hidden');
    overlays.gameover.classList.remove('hidden');
}

function victory() {
    gameState = 'VICTORY';
    huds.player.classList.add('hidden');
    huds.boss.classList.add('hidden');
    setTimeout(() => {
        overlays.victory.classList.remove('hidden');
    }, 1500); // Wait for explosion
}

function update(dt) {
    player.update(dt);
    
    if (roachBoss) roachBoss.update(dt);

    enemies.forEach(e => e.update(dt));
    projectiles.forEach(p => p.update(dt));
    particles.forEach(p => p.update(dt));

    // Cleanup dead entities
    projectiles = projectiles.filter(p => p.active);
    particles = particles.filter(p => p.life > 0);

    // Camera follow (clamp to map boundaries)
    // Desired camera pos
    let targetCamX = player.x - GAME_WIDTH / 2;
    let targetCamY = player.y - GAME_HEIGHT / 2;
    
    // Clamp X to avoid void
    if (targetCamX < 0) targetCamX = 0;
    if (targetCamX > 4800 - GAME_WIDTH + 50) targetCamX = 4800 - GAME_WIDTH + 50;

    // Smooth camera interpolation
    camera.x += (targetCamX - camera.x) * 5 * dt;
    camera.y += (targetCamY - camera.y) * 5 * dt;
}

function render() {
    // Clear background
    ctx.fillStyle = '#1e293b'; // Slate dark blue
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Grid lines for premium feel
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    let startX = -camera.x % 50;
    let startY = -camera.y % 50;
    for (let x = startX; x < GAME_WIDTH; x += 50) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, GAME_HEIGHT); ctx.stroke();
    }
    for (let y = startY; y < GAME_HEIGHT; y += 50) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(GAME_WIDTH, y); ctx.stroke();
    }

    // Draw Platforms
    let platPattern = ctx.createLinearGradient(0, 0, 0, 200);
    platPattern.addColorStop(0, '#94a3b8');
    platPattern.addColorStop(1, '#475569');
    
    for (let p of platforms) {
        ctx.fillStyle = platPattern;
        ctx.fillRect(p.x - camera.x, p.y - camera.y, p.width, p.height);
        // Highlight top edge
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(p.x - camera.x, p.y - camera.y, p.width, 4);
    }

    // Draw Entities
    if (roachBoss) roachBoss.draw(ctx, camera.x, camera.y);
    enemies.forEach(e => { if (e.active) e.draw(ctx, camera.x, camera.y); });
    player.draw(ctx, camera.x, camera.y);
    projectiles.forEach(p => p.draw(ctx, camera.x, camera.y));
    particles.forEach(p => p.draw(ctx, camera.x, camera.y));
}

function gameLoop(time) {
    if (gameState !== 'PLAYING' && gameState !== 'VICTORY') return;
    
    const dt = (time - lastTime) / 1000;
    lastTime = time;

    // Cap dt to prevent huge jumps from tab switching
    if (dt < 0.1) {
        update(dt);
        render();
    }
    
    if (gameState === 'PLAYING') {
        requestAnimationFrame(gameLoop);
    } else if (gameState === 'VICTORY') {
        // Run loop a bit longer for particles
        render();
        update(dt);
        requestAnimationFrame(gameLoop);
    }
}

// --- Init Event Listeners ---
btnStart.addEventListener('click', startGame);
btnRestartFail.addEventListener('click', startGame);
btnRestartWin.addEventListener('click', startGame);

// Draw initial state behind start menu
ctx.fillStyle = '#0f172a';
ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
