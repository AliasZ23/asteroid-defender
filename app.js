// Game Configuration
const CONFIG = {
    canvas: {
        width: 800,
        height: 600
    },
    player: {
        speed: 5,
        size: 15,
        lives: 3,
        fireRate: 200 // milliseconds between shots
    },
    bullet: {
        speed: 8,
        size: 3
    },
    asteroid: {
        baseSpeed: 2,
        minSize: 20,
        maxSize: 60,
        maxCount: 8
    },
    powerUp: {
        spawnChance: 0.02,
        duration: 5000, // 5 seconds
        size: 12
    },
    scoring: {
        large: 20,
        medium: 50,
        small: 100,
        powerUp: 500
    },
    difficulty: {
        increaseRate: 0.1,
        levelThreshold: 1000
    }
};

// Global game instance
let game = null;

// Game State
class GameState {
    constructor() {
        this.current = 'start'; // start, playing, paused, gameOver
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('asteroidDefenderHighScore') || '0');
        this.lives = CONFIG.player.lives;
        this.level = 1;
        this.difficultyMultiplier = 1;
        this.lastShot = 0;
        this.powerUp = {
            active: false,
            type: null,
            endTime: 0
        };
    }

    updateScore(points) {
        this.score += points;
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('asteroidDefenderHighScore', this.highScore.toString());
        }
        
        // Check for level up
        const newLevel = Math.floor(this.score / CONFIG.difficulty.levelThreshold) + 1;
        if (newLevel > this.level) {
            this.level = newLevel;
            this.difficultyMultiplier = 1 + (this.level - 1) * CONFIG.difficulty.increaseRate;
        }
    }

    reset() {
        this.score = 0;
        this.lives = CONFIG.player.lives;
        this.level = 1;
        this.difficultyMultiplier = 1;
        this.lastShot = 0;
        this.powerUp = {
            active: false,
            type: null,
            endTime: 0
        };
    }
}

// Vector2D utility class
class Vector2D {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    add(other) {
        return new Vector2D(this.x + other.x, this.y + other.y);
    }

    multiply(scalar) {
        return new Vector2D(this.x * scalar, this.y * scalar);
    }

    magnitude() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    normalize() {
        const mag = this.magnitude();
        return mag > 0 ? new Vector2D(this.x / mag, this.y / mag) : new Vector2D(0, 0);
    }

    distanceTo(other) {
        const dx = this.x - other.x;
        const dy = this.y - other.y;
        return Math.sqrt(dx * dx + dy * dy);
    }
}

// Particle system for explosions
class Particle {
    constructor(x, y, color = '#ffffff') {
        this.position = new Vector2D(x, y);
        this.velocity = new Vector2D(
            (Math.random() - 0.5) * 6,
            (Math.random() - 0.5) * 6
        );
        this.life = 1.0;
        this.decay = Math.random() * 0.03 + 0.02;
        this.size = Math.random() * 3 + 1;
        this.color = color;
    }

    update() {
        this.position = this.position.add(this.velocity);
        this.life -= this.decay;
        this.size *= 0.98;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.position.x, this.position.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    isDead() {
        return this.life <= 0;
    }
}

// Player spaceship
class Player {
    constructor(x, y) {
        this.position = new Vector2D(x, y);
        this.velocity = new Vector2D(0, 0);
        this.size = CONFIG.player.size;
        this.rotation = 0;
        this.thrust = false;
        this.shield = false;
        this.shieldTime = 0;
    }

    update(keys) {
        // Movement
        this.velocity = new Vector2D(0, 0);
        
        if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
            this.velocity.x = -CONFIG.player.speed;
        }
        if (keys['ArrowRight'] || keys['d'] || keys['D']) {
            this.velocity.x = CONFIG.player.speed;
        }
        if (keys['ArrowUp'] || keys['w'] || keys['W']) {
            this.velocity.y = -CONFIG.player.speed;
        }
        if (keys['ArrowDown'] || keys['s'] || keys['S']) {
            this.velocity.y = CONFIG.player.speed;
        }

        // Update position
        this.position = this.position.add(this.velocity);

        // Keep player on screen
        this.position.x = Math.max(this.size, Math.min(CONFIG.canvas.width - this.size, this.position.x));
        this.position.y = Math.max(this.size, Math.min(CONFIG.canvas.height - this.size, this.position.y));

        // Update shield
        if (this.shield && Date.now() > this.shieldTime) {
            this.shield = false;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.position.x, this.position.y);
        
        // Draw shield if active
        if (this.shield) {
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, this.size + 8, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Draw player ship
        ctx.fillStyle = '#00ff00';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -this.size);
        ctx.lineTo(-this.size * 0.7, this.size);
        ctx.lineTo(0, this.size * 0.7);
        ctx.lineTo(this.size * 0.7, this.size);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        ctx.restore();
    }

    activateShield() {
        this.shield = true;
        this.shieldTime = Date.now() + CONFIG.powerUp.duration;
    }
}

// Bullet class
class Bullet {
    constructor(x, y, direction) {
        this.position = new Vector2D(x, y);
        this.velocity = direction.normalize().multiply(CONFIG.bullet.speed);
        this.size = CONFIG.bullet.size;
        this.life = 100; // frames
    }

    update() {
        this.position = this.position.add(this.velocity);
        this.life--;
    }

    draw(ctx) {
        ctx.fillStyle = '#ffff00';
        ctx.beginPath();
        ctx.arc(this.position.x, this.position.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }

    isOffScreen() {
        return this.position.x < 0 || this.position.x > CONFIG.canvas.width ||
               this.position.y < 0 || this.position.y > CONFIG.canvas.height ||
               this.life <= 0;
    }
}

// Asteroid class
class Asteroid {
    constructor(x, y, size, velocity) {
        this.position = new Vector2D(x, y);
        this.velocity = velocity || this.getRandomVelocity();
        this.size = size || (CONFIG.asteroid.minSize + Math.random() * (CONFIG.asteroid.maxSize - CONFIG.asteroid.minSize));
        this.rotation = Math.random() * Math.PI * 2;
        this.rotationSpeed = (Math.random() - 0.5) * 0.1;
        this.color = this.getAsteroidColor();
        this.vertices = this.generateVertices();
    }

    getRandomVelocity() {
        const angle = Math.random() * Math.PI * 2;
        const speed = CONFIG.asteroid.baseSpeed * (0.5 + Math.random() * 0.5);
        return new Vector2D(Math.cos(angle) * speed, Math.sin(angle) * speed);
    }

    getAsteroidColor() {
        const colors = ['#8B4513', '#A0522D', '#CD853F'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    generateVertices() {
        const vertices = [];
        const numVertices = 8 + Math.floor(Math.random() * 4);
        
        for (let i = 0; i < numVertices; i++) {
            const angle = (i / numVertices) * Math.PI * 2;
            const radius = this.size * (0.8 + Math.random() * 0.4);
            vertices.push({
                x: Math.cos(angle) * radius,
                y: Math.sin(angle) * radius
            });
        }
        
        return vertices;
    }

    update() {
        this.position = this.position.add(this.velocity);
        this.rotation += this.rotationSpeed;

        // Wrap around screen edges
        if (this.position.x < -this.size) this.position.x = CONFIG.canvas.width + this.size;
        if (this.position.x > CONFIG.canvas.width + this.size) this.position.x = -this.size;
        if (this.position.y < -this.size) this.position.y = CONFIG.canvas.height + this.size;
        if (this.position.y > CONFIG.canvas.height + this.size) this.position.y = -this.size;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.position.x, this.position.y);
        ctx.rotate(this.rotation);
        
        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        
        ctx.beginPath();
        ctx.moveTo(this.vertices[0].x, this.vertices[0].y);
        for (let i = 1; i < this.vertices.length; i++) {
            ctx.lineTo(this.vertices[i].x, this.vertices[i].y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        ctx.restore();
    }

    split() {
        if (this.size < CONFIG.asteroid.minSize * 1.5) return [];
        
        const newSize = this.size * 0.6;
        const fragments = [];
        
        for (let i = 0; i < 2; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = CONFIG.asteroid.baseSpeed * (1 + Math.random());
            const velocity = new Vector2D(Math.cos(angle) * speed, Math.sin(angle) * speed);
            
            fragments.push(new Asteroid(
                this.position.x + (Math.random() - 0.5) * this.size,
                this.position.y + (Math.random() - 0.5) * this.size,
                newSize,
                velocity
            ));
        }
        
        return fragments;
    }

    getScore() {
        if (this.size >= CONFIG.asteroid.maxSize * 0.8) return CONFIG.scoring.large;
        if (this.size >= CONFIG.asteroid.maxSize * 0.5) return CONFIG.scoring.medium;
        return CONFIG.scoring.small;
    }
}

// Power-up class
class PowerUp {
    constructor(x, y) {
        this.position = new Vector2D(x, y);
        this.velocity = new Vector2D((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2);
        this.size = CONFIG.powerUp.size;
        this.rotation = 0;
        this.rotationSpeed = 0.1;
        this.life = 300; // frames
        this.types = ['shield', 'rapidFire', 'extraPoints'];
        this.type = this.types[Math.floor(Math.random() * this.types.length)];
        this.color = this.getColor();
    }

    getColor() {
        switch (this.type) {
            case 'shield': return '#00ffff';
            case 'rapidFire': return '#ff0000';
            case 'extraPoints': return '#ffff00';
            default: return '#ff00ff';
        }
    }

    update() {
        this.position = this.position.add(this.velocity);
        this.rotation += this.rotationSpeed;
        this.life--;

        // Bounce off edges
        if (this.position.x < this.size || this.position.x > CONFIG.canvas.width - this.size) {
            this.velocity.x *= -1;
        }
        if (this.position.y < this.size || this.position.y > CONFIG.canvas.height - this.size) {
            this.velocity.y *= -1;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.position.x, this.position.y);
        ctx.rotate(this.rotation);
        
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.fillStyle = this.color + '44';
        
        // Draw power-up symbol
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (i / 6) * Math.PI * 2;
            const radius = i % 2 === 0 ? this.size : this.size * 0.6;
            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        ctx.restore();
    }

    isExpired() {
        return this.life <= 0;
    }
}

// Sound system using Web Audio API
class SoundSystem {
    constructor() {
        this.audioContext = null;
        this.sounds = {};
        this.init();
    }

    init() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.warn('Web Audio API not supported');
        }
    }

    createSound(frequency, duration, type = 'sine') {
        if (!this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
        oscillator.type = type;
        
        gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + duration);
    }

    playShoot() {
        this.createSound(800, 0.1, 'square');
    }

    playExplosion() {
        this.createSound(100, 0.3, 'sawtooth');
    }

    playPowerUp() {
        this.createSound(600, 0.2, 'sine');
        setTimeout(() => this.createSound(800, 0.2, 'sine'), 100);
    }

    playGameOver() {
        this.createSound(200, 0.5, 'triangle');
        setTimeout(() => this.createSound(150, 0.5, 'triangle'), 200);
        setTimeout(() => this.createSound(100, 1, 'triangle'), 400);
    }
}

// Main Game class
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.state = new GameState();
        this.soundSystem = new SoundSystem();
        
        // Game objects
        this.player = null;
        this.bullets = [];
        this.asteroids = [];
        this.powerUps = [];
        this.particles = [];
        
        // Input handling
        this.keys = {};
        this.setupEventListeners();
        
        // Game loop
        this.lastTime = 0;
        this.animationId = null;
        
        // Power-up effects
        this.rapidFire = false;
        this.rapidFireEnd = 0;
        this.extraPoints = false;
        this.extraPointsEnd = 0;
        
        // UI elements
        this.setupUI();
    }

    setupEventListeners() {
        // Keyboard input
        document.addEventListener('keydown', (e) => {
            this.keys[e.key] = true;
            
            // Game controls
            if (e.key === ' ' && this.state.current === 'playing') {
                e.preventDefault();
                this.shoot();
            } else if (e.key === 'p' || e.key === 'P') {
                e.preventDefault();
                if (this.state.current === 'playing') {
                    this.pause();
                } else if (this.state.current === 'paused') {
                    this.resume();
                }
            } else if (e.key === 'r' || e.key === 'R') {
                if (this.state.current === 'gameOver') {
                    this.restart();
                }
            } else if (e.key === ' ') {
                if (this.state.current === 'start') {
                    e.preventDefault();
                    this.start();
                }
            }
        });

        document.addEventListener('keyup', (e) => {
            this.keys[e.key] = false;
        });

        // Prevent default behavior for game keys
        document.addEventListener('keydown', (e) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
                e.preventDefault();
            }
        });
    }

    setupUI() {
        // Get UI elements
        this.startScreen = document.getElementById('startScreen');
        this.gameOverScreen = document.getElementById('gameOverScreen');
        this.pauseScreen = document.getElementById('pauseScreen');
        this.gameHUD = document.getElementById('gameHUD');
        
        // HUD elements
        this.scoreDisplay = document.getElementById('scoreDisplay');
        this.livesDisplay = document.getElementById('livesDisplay');
        this.levelDisplay = document.getElementById('levelDisplay');
        this.powerUpIndicator = document.getElementById('powerUpIndicator');
        this.powerUpText = document.getElementById('powerUpText');
        this.powerUpTimer = document.getElementById('powerUpTimer');
        
        // Game over elements
        this.finalScore = document.getElementById('finalScore');
        this.highScore = document.getElementById('highScore');
        
        // Update high score display
        this.highScore.textContent = this.state.highScore;
    }

    start() {
        console.log('Starting game...');
        this.state.current = 'playing';
        this.state.reset();
        
        // Initialize game objects
        this.player = new Player(CONFIG.canvas.width / 2, CONFIG.canvas.height / 2);
        this.bullets = [];
        this.asteroids = [];
        this.powerUps = [];
        this.particles = [];
        
        // Reset power-up effects
        this.rapidFire = false;
        this.extraPoints = false;
        
        // Spawn initial asteroids
        this.spawnAsteroids(4);
        
        // Show game HUD
        this.showScreen('hud');
        
        // Start game loop
        this.gameLoop();
    }

    pause() {
        if (this.state.current === 'playing') {
            this.state.current = 'paused';
            this.showScreen('pause');
            if (this.animationId) {
                cancelAnimationFrame(this.animationId);
            }
        }
    }

    resume() {
        if (this.state.current === 'paused') {
            this.state.current = 'playing';
            this.showScreen('hud');
            this.gameLoop();
        }
    }

    restart() {
        this.start();
    }

    gameOver() {
        this.state.current = 'gameOver';
        this.soundSystem.playGameOver();
        
        // Update final scores
        this.finalScore.textContent = this.state.score;
        this.highScore.textContent = this.state.highScore;
        
        this.showScreen('gameOver');
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }

    showScreen(screenName) {
        console.log('Showing screen:', screenName);
        
        // Hide all screens first
        this.startScreen.style.display = 'none';
        this.gameOverScreen.style.display = 'none';
        this.pauseScreen.style.display = 'none';
        this.gameHUD.style.display = 'none';
        
        // Show requested screen
        switch (screenName) {
            case 'start':
                this.startScreen.style.display = 'flex';
                break;
            case 'gameOver':
                this.gameOverScreen.style.display = 'flex';
                break;
            case 'pause':
                this.pauseScreen.style.display = 'flex';
                break;
            case 'hud':
                this.gameHUD.style.display = 'block';
                break;
        }
    }

    spawnAsteroids(count) {
        for (let i = 0; i < count; i++) {
            this.spawnAsteroid();
        }
    }

    spawnAsteroid() {
        // Spawn from edges
        const side = Math.floor(Math.random() * 4);
        let x, y;
        
        switch (side) {
            case 0: // Top
                x = Math.random() * CONFIG.canvas.width;
                y = -CONFIG.asteroid.maxSize;
                break;
            case 1: // Right
                x = CONFIG.canvas.width + CONFIG.asteroid.maxSize;
                y = Math.random() * CONFIG.canvas.height;
                break;
            case 2: // Bottom
                x = Math.random() * CONFIG.canvas.width;
                y = CONFIG.canvas.height + CONFIG.asteroid.maxSize;
                break;
            case 3: // Left
                x = -CONFIG.asteroid.maxSize;
                y = Math.random() * CONFIG.canvas.height;
                break;
        }
        
        // Create velocity toward center with some randomness
        const centerX = CONFIG.canvas.width / 2;
        const centerY = CONFIG.canvas.height / 2;
        const angle = Math.atan2(centerY - y, centerX - x) + (Math.random() - 0.5) * 0.5;
        const speed = CONFIG.asteroid.baseSpeed * this.state.difficultyMultiplier * (0.5 + Math.random() * 0.5);
        
        const velocity = new Vector2D(Math.cos(angle) * speed, Math.sin(angle) * speed);
        this.asteroids.push(new Asteroid(x, y, null, velocity));
    }

    spawnPowerUp(x, y) {
        if (Math.random() < CONFIG.powerUp.spawnChance * 10) { // Increased chance for testing
            this.powerUps.push(new PowerUp(x, y));
        }
    }

    shoot() {
        const now = Date.now();
        const fireRate = this.rapidFire ? CONFIG.player.fireRate / 3 : CONFIG.player.fireRate;
        
        if (now - this.state.lastShot >= fireRate) {
            const direction = new Vector2D(0, -1);
            this.bullets.push(new Bullet(this.player.position.x, this.player.position.y - 20, direction));
            this.soundSystem.playShoot();
            this.state.lastShot = now;
        }
    }

    update() {
        if (this.state.current !== 'playing') return;
        
        // Update power-up effects
        const now = Date.now();
        if (this.rapidFire && now > this.rapidFireEnd) {
            this.rapidFire = false;
        }
        if (this.extraPoints && now > this.extraPointsEnd) {
            this.extraPoints = false;
        }
        
        // Update player
        if (this.player) {
            this.player.update(this.keys);
        }
        
        // Update bullets
        this.bullets = this.bullets.filter(bullet => {
            bullet.update();
            return !bullet.isOffScreen();
        });
        
        // Update asteroids
        this.asteroids.forEach(asteroid => asteroid.update());
        
        // Update power-ups
        this.powerUps = this.powerUps.filter(powerUp => {
            powerUp.update();
            return !powerUp.isExpired();
        });
        
        // Update particles
        this.particles = this.particles.filter(particle => {
            particle.update();
            return !particle.isDead();
        });
        
        // Check collisions
        this.checkCollisions();
        
        // Spawn new asteroids if needed
        if (this.asteroids.length < Math.min(CONFIG.asteroid.maxCount, 3 + this.state.level)) {
            if (Math.random() < 0.02 * this.state.difficultyMultiplier) {
                this.spawnAsteroid();
            }
        }
        
        // Update UI
        this.updateHUD();
    }

    checkCollisions() {
        if (!this.player) return;
        
        // Bullet-asteroid collisions
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            for (let j = this.asteroids.length - 1; j >= 0; j--) {
                const bullet = this.bullets[i];
                const asteroid = this.asteroids[j];
                
                if (bullet && asteroid && bullet.position.distanceTo(asteroid.position) < bullet.size + asteroid.size) {
                    // Create explosion particles
                    this.createExplosion(asteroid.position.x, asteroid.position.y, asteroid.color);
                    
                    // Award points
                    let points = asteroid.getScore();
                    if (this.extraPoints) points *= 2;
                    this.state.updateScore(points);
                    
                    // Split asteroid
                    const fragments = asteroid.split();
                    this.asteroids.splice(j, 1);
                    this.asteroids.push(...fragments);
                    
                    // Remove bullet
                    this.bullets.splice(i, 1);
                    
                    // Spawn power-up chance
                    this.spawnPowerUp(asteroid.position.x, asteroid.position.y);
                    
                    this.soundSystem.playExplosion();
                    break;
                }
            }
        }
        
        // Player-asteroid collisions
        if (!this.player.shield) {
            for (let i = this.asteroids.length - 1; i >= 0; i--) {
                const asteroid = this.asteroids[i];
                if (this.player.position.distanceTo(asteroid.position) < this.player.size + asteroid.size) {
                    // Create explosion
                    this.createExplosion(this.player.position.x, this.player.position.y, '#ff0000');
                    
                    // Lose life
                    this.state.lives--;
                    
                    // Remove asteroid
                    this.asteroids.splice(i, 1);
                    
                    // Check game over
                    if (this.state.lives <= 0) {
                        this.gameOver();
                        return;
                    }
                    
                    // Brief invincibility
                    this.player.activateShield();
                    break;
                }
            }
        }
        
        // Player-power-up collisions
        for (let i = this.powerUps.length - 1; i >= 0; i--) {
            const powerUp = this.powerUps[i];
            if (this.player.position.distanceTo(powerUp.position) < this.player.size + powerUp.size) {
                this.activatePowerUp(powerUp.type);
                this.powerUps.splice(i, 1);
                this.soundSystem.playPowerUp();
                this.state.updateScore(CONFIG.scoring.powerUp);
            }
        }
    }

    activatePowerUp(type) {
        const now = Date.now();
        const duration = CONFIG.powerUp.duration;
        
        switch (type) {
            case 'shield':
                if (this.player) {
                    this.player.activateShield();
                }
                this.showPowerUpIndicator('SHIELD', duration);
                break;
            case 'rapidFire':
                this.rapidFire = true;
                this.rapidFireEnd = now + duration;
                this.showPowerUpIndicator('RAPID FIRE', duration);
                break;
            case 'extraPoints':
                this.extraPoints = true;
                this.extraPointsEnd = now + duration;
                this.showPowerUpIndicator('2X POINTS', duration);
                break;
        }
    }

    showPowerUpIndicator(text, duration) {
        if (!this.powerUpIndicator) return;
        
        this.powerUpIndicator.style.display = 'block';
        this.powerUpText.textContent = text;
        this.powerUpTimer.style.width = '100%';
        this.powerUpTimer.style.transitionDuration = duration + 'ms';
        
        // Start timer animation
        setTimeout(() => {
            this.powerUpTimer.style.width = '0%';
        }, 50);
        
        // Hide indicator when done
        setTimeout(() => {
            this.powerUpIndicator.style.display = 'none';
        }, duration + 100);
    }

    createExplosion(x, y, color = '#ffffff') {
        for (let i = 0; i < 15; i++) {
            this.particles.push(new Particle(x, y, color));
        }
    }

    updateHUD() {
        if (this.scoreDisplay) this.scoreDisplay.textContent = this.state.score;
        if (this.livesDisplay) this.livesDisplay.textContent = this.state.lives;
        if (this.levelDisplay) this.levelDisplay.textContent = this.state.level;
    }

    draw() {
        // Clear canvas with space background
        this.ctx.fillStyle = '#000011';
        this.ctx.fillRect(0, 0, CONFIG.canvas.width, CONFIG.canvas.height);
        
        // Draw stars background
        this.drawStars();
        
        // Draw game objects
        if (this.player) this.player.draw(this.ctx);
        
        this.bullets.forEach(bullet => bullet.draw(this.ctx));
        this.asteroids.forEach(asteroid => asteroid.draw(this.ctx));
        this.powerUps.forEach(powerUp => powerUp.draw(this.ctx));
        this.particles.forEach(particle => particle.draw(this.ctx));
    }

    drawStars() {
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        
        // Static stars pattern
        const starCount = 100;
        for (let i = 0; i < starCount; i++) {
            const x = (i * 73) % CONFIG.canvas.width;
            const y = (i * 97) % CONFIG.canvas.height;
            const size = (i % 3) * 0.5 + 0.5;
            
            this.ctx.beginPath();
            this.ctx.arc(x, y, size, 0, Math.PI * 2);
            this.ctx.fill();
        }
    }

    gameLoop(currentTime = 0) {
        if (this.state.current === 'playing') {
            this.update();
            this.draw();
            this.animationId = requestAnimationFrame((time) => this.gameLoop(time));
        }
    }
}

// Global functions for UI buttons
function startGame() {
    console.log('startGame function called');
    if (game) {
        game.start();
    } else {
        console.error('Game instance not found');
    }
}

function restartGame() {
    if (game) {
        game.restart();
    }
}

function showStartScreen() {
    if (game) {
        game.state.current = 'start';
        game.showScreen('start');
    }
}

function resumeGame() {
    if (game) {
        game.resume();
    }
}

// Initialize game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM Content Loaded');
    game = new Game();
    game.showScreen('start');
});

// Fallback initialization for window load event
window.addEventListener('load', () => {
    console.log('Window Loaded');
    if (!game) {
        game = new Game();
        game.showScreen('start');
    }
});