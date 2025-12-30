// Cosmic Serpent: Neon Odyssey - Main Game Script

// Add roundRect to CanvasRenderingContext2D prototype
if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function(x, y, width, height, radius) {
        if (width < 2 * radius) radius = width / 2;
        if (height < 2 * radius) radius = height / 2;
        
        this.beginPath();
        this.moveTo(x + radius, y);
        this.arcTo(x + width, y, x + width, y + height, radius);
        this.arcTo(x + width, y + height, x, y + height, radius);
        this.arcTo(x, y + height, x, y, radius);
        this.arcTo(x, y, x + width, y, radius);
        this.closePath();
        return this;
    };
}

class CosmicSerpentGame {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        
        // Set canvas size
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        
        // Initialize Three.js for 3D effects
        this.initThreeJS();
        
        // Initialize PixiJS for enhanced 2D rendering
        this.initPixiJS();
        
        // Game state
        this.gameState = 'start'; // start, playing, paused, gameOver
        this.score = 0;
        this.level = 1;
        this.highScore = localStorage.getItem('cosmicSerpentHighScore') || 0;
        
        // Game objects
        this.snake = [];
        this.apple = { x: 0, y: 0 };
        this.direction = { x: 1, y: 0 };
        this.nextDirection = { x: 1, y: 0 };
        this.speed = 5;
        this.gridSize = 20;
        
        // Visual effects
        this.particles = [];
        this.snakeTrail = [];
        this.stars = [];
        this.cometMode = false;
        this.cometModeTimer = 0;
        this.applesEaten = 0;
        
        // Sound effects
        this.sounds = {};
        
        // Initialize game
        this.init();
    }
    
    initThreeJS() {
        // Create a minimal Three.js scene for background effects
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, this.width / this.height, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(this.width, this.height);
        this.renderer.setClearColor(0x000000, 0);
        
        // Add the Three.js canvas to the page
        const threeContainer = document.createElement('div');
        threeContainer.style.position = 'absolute';
        threeContainer.style.top = '0';
        threeContainer.style.left = '0';
        threeContainer.style.zIndex = '0';
        threeContainer.appendChild(this.renderer.domElement);
        document.getElementById('game-container').appendChild(threeContainer);
        
        // Create stars for Three.js scene
        const starGeometry = new THREE.BufferGeometry();
        const starPositions = new Float32Array(5000 * 3);
        
        for (let i = 0; i < 5000; i++) {
            const i3 = i * 3;
            starPositions[i3] = (Math.random() - 0.5) * 2000;
            starPositions[i3 + 1] = (Math.random() - 0.5) * 2000;
            starPositions[i3 + 2] = (Math.random() - 0.5) * 2000;
        }
        
        starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
        
        const starMaterial = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 1,
            transparent: true,
            opacity: 0.8
        });
        
        this.stars3D = new THREE.Points(starGeometry, starMaterial);
        this.scene.add(this.stars3D);
        
        this.camera.position.z = 500;
    }
    
    initPixiJS() {
        // Initialize PixiJS application for enhanced 2D rendering
        this.pixiApp = new PIXI.Application({
            width: this.width,
            height: this.height,
            transparent: true,
            antialias: true
        });
        
        // Add PixiJS canvas to the page
        const pixiContainer = document.createElement('div');
        pixiContainer.style.position = 'absolute';
        pixiContainer.style.top = '0';
        pixiContainer.style.left = '0';
        pixiContainer.style.zIndex = '2';
        pixiContainer.appendChild(this.pixiApp.view);
        document.getElementById('game-container').appendChild(pixiContainer);
        
        // Create particle container
        this.particleContainer = new PIXI.ParticleContainer(10000, {
            scale: true,
            position: true,
            rotation: true,
            uvs: true,
            alpha: true
        });
        
        this.pixiApp.stage.addChild(this.particleContainer);
    }
    
    init() {
        // Initialize stars for background
        this.initStars();
        
        // Initialize snake
        this.initSnake();
        
        // Place first apple
        this.placeApple();
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Initialize sounds
        this.initSounds();
        
        // Start game loop
        this.gameLoop();
        
        // Load high scores
        this.loadHighScores();
    }
    
    initStars() {
        // Create stars for background parallax effect
        for (let i = 0; i < 200; i++) {
            this.stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 2 + 1,
                speed: Math.random() * 0.5 + 0.1,
                opacity: Math.random() * 0.8 + 0.2
            });
        }
    }
    
    initSnake() {
        // Initialize snake in the center of the screen
        const startX = Math.floor(this.width / 2 / this.gridSize) * this.gridSize;
        const startY = Math.floor(this.height / 2 / this.gridSize) * this.gridSize;
        
        this.snake = [
            { x: startX, y: startY },
            { x: startX - this.gridSize, y: startY },
            { x: startX - this.gridSize * 2, y: startY }
        ];
    }
    
    placeApple() {
        // Place apple at random position (not on snake)
        let newApple;
        let onSnake;
        
        do {
            onSnake = false;
            newApple = {
                x: Math.floor(Math.random() * (this.width / this.gridSize)) * this.gridSize,
                y: Math.floor(Math.random() * (this.height / this.gridSize)) * this.gridSize
            };
            
            // Check if apple is on snake
            for (let segment of this.snake) {
                if (segment.x === newApple.x && segment.y === newApple.y) {
                    onSnake = true;
                    break;
                }
            }
        } while (onSnake);
        
        this.apple = newApple;
        
        // Add particles around apple
        this.createAppleParticles();
    }
    
    createAppleParticles() {
        for (let i = 0; i < 20; i++) {
            // Create PixiJS particle
            const particle = new PIXI.Graphics();
            const size = Math.random() * 3 + 1;
            const hue = Math.random() * 60 + 20;
            const color = PIXI.utils.rgb2hex([Math.random(), 1, 0.7]); // HSL to RGB conversion
            
            particle.beginFill(color);
            particle.drawCircle(0, 0, size);
            particle.endFill();
            
            particle.x = this.apple.x + this.gridSize / 2;
            particle.y = this.apple.y + this.gridSize / 2;
            particle.alpha = 1;
            particle.speedX = (Math.random() - 0.5) * 2;
            particle.speedY = (Math.random() - 0.5) * 2;
            particle.life = 60;
            particle.maxLife = 60;
            
            this.particleContainer.addChild(particle);
        }
    }
    
    setupEventListeners() {
        // Keyboard controls
        document.addEventListener('keydown', (e) => {
            switch(e.key) {
                case 'ArrowUp':
                    if (this.direction.y === 0) this.nextDirection = { x: 0, y: -1 };
                    break;
                case 'ArrowDown':
                    if (this.direction.y === 0) this.nextDirection = { x: 0, y: 1 };
                    break;
                case 'ArrowLeft':
                    if (this.direction.x === 0) this.nextDirection = { x: -1, y: 0 };
                    break;
                case 'ArrowRight':
                    if (this.direction.x === 0) this.nextDirection = { x: 1, y: 0 };
                    break;
                case ' ':
                    if (this.gameState === 'playing') {
                        this.gameState = 'paused';
                        document.getElementById('pause-screen').classList.remove('hidden');
                    } else if (this.gameState === 'paused') {
                        this.gameState = 'playing';
                        document.getElementById('pause-screen').classList.add('hidden');
                    }
                    break;
            }
        });
        
        // Button event listeners
        document.getElementById('start-btn').addEventListener('click', () => {
            this.startGame();
        });
        
        document.getElementById('resume-btn').addEventListener('click', () => {
            this.gameState = 'playing';
            document.getElementById('pause-screen').classList.add('hidden');
        });
        
        document.getElementById('restart-btn').addEventListener('click', () => {
            this.resetGame();
            this.gameState = 'playing';
            document.getElementById('game-over-screen').classList.add('hidden');
        });
        
        document.getElementById('settings-btn').addEventListener('click', () => {
            document.getElementById('pause-screen').classList.add('hidden');
            document.getElementById('settings-screen').classList.remove('hidden');
        });
        
        document.getElementById('back-to-game-btn').addEventListener('click', () => {
            document.getElementById('settings-screen').classList.add('hidden');
            document.getElementById('pause-screen').classList.remove('hidden');
        });
        
        // Touch controls for mobile
        let touchStartX = 0;
        let touchStartY = 0;
        
        this.canvas.addEventListener('touchstart', (e) => {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            e.preventDefault();
        });
        
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
        });
        
        this.canvas.addEventListener('touchend', (e) => {
            const touchEndX = e.changedTouches[0].clientX;
            const touchEndY = e.changedTouches[0].clientY;
            
            const diffX = touchEndX - touchStartX;
            const diffY = touchEndY - touchStartY;
            
            // Determine swipe direction
            if (Math.abs(diffX) > Math.abs(diffY)) {
                // Horizontal swipe
                if (diffX > 0 && this.direction.x === 0) {
                    this.nextDirection = { x: 1, y: 0 }; // Right
                } else if (diffX < 0 && this.direction.x === 0) {
                    this.nextDirection = { x: -1, y: 0 }; // Left
                }
            } else {
                // Vertical swipe
                if (diffY > 0 && this.direction.y === 0) {
                    this.nextDirection = { x: 0, y: 1 }; // Down
                } else if (diffY < 0 && this.direction.y === 0) {
                    this.nextDirection = { x: 0, y: -1 }; // Up
                }
            }
            
            e.preventDefault();
        });
        
        // Window resize
        window.addEventListener('resize', () => {
            this.width = window.innerWidth;
            this.height = window.innerHeight;
            this.canvas.width = this.width;
            this.canvas.height = this.height;
        });
    }
    
    startGame() {
        this.gameState = 'playing';
        document.getElementById('start-screen').classList.add('hidden');
    }
    
    resetGame() {
        this.score = 0;
        this.level = 1;
        this.speed = 5;
        this.cometMode = false;
        this.cometModeTimer = 0;
        this.applesEaten = 0;
        
        this.updateScore();
        
        this.direction = { x: 1, y: 0 };
        this.nextDirection = { x: 1, y: 0 };
        
        this.initSnake();
        this.placeApple();
    }
    
    update() {
        if (this.gameState !== 'playing') return;
        
        // Update direction
        this.direction = { ...this.nextDirection };
        
        // Move snake at appropriate interval (not every frame for game feel)
        if (!this.moveCounter) this.moveCounter = 0;
        this.moveCounter++;
        
        // Calculate movement speed based on level
        const moveInterval = Math.max(5, 15 - this.level); // Faster as level increases
        
        if (this.moveCounter >= moveInterval) {
            this.moveCounter = 0;
            
            // Save current head position for trail
            const head = { ...this.snake[0] };
            
            // Move snake
            const newHead = {
                x: head.x + this.direction.x * this.gridSize,
                y: head.y + this.direction.y * this.gridSize
            };
            
            // Add to trail
            this.snakeTrail.unshift({
                x: head.x,
                y: head.y,
                life: 20
            });
            
            // Remove old trail segments
            this.snakeTrail = this.snakeTrail.filter(segment => segment.life > 0);
            this.snakeTrail.forEach(segment => segment.life--);
            
            // Add new head
            this.snake.unshift(newHead);
            
            // Check for collision with apple
            if (newHead.x === this.apple.x && newHead.y === this.apple.y) {
                // Eat apple
                this.score += this.cometMode ? 5 : 1; // Extra points in comet mode
                this.applesEaten++;
                
                // Activate comet mode after 5 apples
                if (this.applesEaten % 5 === 0) {
                    this.activateCometMode();
                }
                
                // Increase level every 10 apples
                if (this.score > 0 && this.score % 10 === 0) {
                    this.level++;
                    this.updateScore();
                    this.playSound('levelUp');
                }
                
                this.updateScore();
                this.placeApple();
                
                // Add particles for apple collection
                this.createCollectionParticles(newHead.x, newHead.y);
                
                // Play sound effect
                this.playSound('eat');
            } else {
                // Remove tail if no apple eaten
                this.snake.pop();
            }
            
            // Check for collisions
            if (this.checkCollision()) {
                this.gameOver();
                return;
            }
        }
        
        // Update particles
        this.updateParticles();
        
        // Update comet mode timer
        if (this.cometMode) {
            this.cometModeTimer--;
            if (this.cometModeTimer <= 0) {
                this.cometMode = false;
            }
        }
    }
    
    activateCometMode() {
        this.cometMode = true;
        this.cometModeTimer = 300; // 5 seconds at 60fps
        
        // Add special particles
        for (let i = 0; i < 50; i++) {
            // Create PixiJS particle
            const particle = new PIXI.Graphics();
            const size = Math.random() * 4 + 2;
            const hue = Math.random() * 60 + 180;
            const color = PIXI.utils.rgb2hex([Math.random(), 1, 0.7]);
            
            particle.beginFill(color);
            particle.drawCircle(0, 0, size);
            particle.endFill();
            
            particle.x = this.snake[0].x;
            particle.y = this.snake[0].y;
            particle.alpha = 1;
            particle.speedX = (Math.random() - 0.5) * 4;
            particle.speedY = (Math.random() - 0.5) * 4;
            particle.life = 90;
            particle.maxLife = 90;
            
            this.particleContainer.addChild(particle);
        }
    }
    
    checkCollision() {
        const head = this.snake[0];
        
        // Wall collision
        if (head.x < 0 || head.x >= this.width || head.y < 0 || head.y >= this.height) {
            return true;
        }
        
        // Self collision
        for (let i = 1; i < this.snake.length; i++) {
            if (head.x === this.snake[i].x && head.y === this.snake[i].y) {
                return true;
            }
        }
        
        return false;
    }
    
    updateParticles() {
        // Update PixiJS particles
        for (let i = this.particleContainer.children.length - 1; i >= 0; i--) {
            const particle = this.particleContainer.children[i];
            
            particle.x += particle.speedX;
            particle.y += particle.speedY;
            particle.life--;
            
            // Update alpha based on life
            particle.alpha = particle.life / particle.maxLife;
            
            if (particle.life <= 0) {
                this.particleContainer.removeChild(particle);
            }
        }
    }
    
    createCollectionParticles(x, y) {
        for (let i = 0; i < 30; i++) {
            // Create PixiJS particle
            const particle = new PIXI.Graphics();
            const size = Math.random() * 4 + 2;
            const hue = Math.random() * 60 + 40;
            const color = PIXI.utils.rgb2hex([Math.random(), 1, 0.7]);
            
            particle.beginFill(color);
            particle.drawCircle(0, 0, size);
            particle.endFill();
            
            particle.x = x;
            particle.y = y;
            particle.alpha = 1;
            particle.speedX = (Math.random() - 0.5) * 5;
            particle.speedY = (Math.random() - 0.5) * 5;
            particle.life = 60;
            particle.maxLife = 60;
            
            this.particleContainer.addChild(particle);
        }
    }
    
    updateScore() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('level').textContent = this.level;
        
        // Update high score if needed
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('cosmicSerpentHighScore', this.highScore);
        }
    }
    
    initSounds() {
        // Create audio context for sound effects
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // Create different sound effects
            this.sounds.eat = this.createSoundEffect(200, 0.1, 'square');
            this.sounds.gameOver = this.createSoundEffect(100, 0.3, 'sawtooth');
            this.sounds.levelUp = this.createSoundEffect(300, 0.2, 'sine');
        } catch (e) {
            console.log('Web Audio API not supported');
        }
    }
    
    createSoundEffect(frequency, duration, type) {
        if (!this.audioContext) return null;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.type = type;
        oscillator.frequency.value = frequency;
        
        gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        return { oscillator, gainNode, duration };
    }
    
    playSound(soundType) {
        if (!this.audioContext) return;
        
        const sound = this.sounds[soundType];
        if (!sound) return;
        
        // Create a new sound instance to allow overlapping
        const newSound = this.createSoundEffect(
            sound.oscillator.frequency.value,
            sound.duration,
            sound.oscillator.type
        );
        
        if (newSound) {
            newSound.oscillator.start();
            newSound.oscillator.stop(this.audioContext.currentTime + newSound.duration);
        }
    }
    
    gameOver() {
        this.gameState = 'gameOver';
        
        // Update game over screen
        document.getElementById('final-score').textContent = this.score;
        document.getElementById('final-level').textContent = this.level;
        
        // Show game over screen
        document.getElementById('game-over-screen').classList.remove('hidden');
        
        // Save high scores
        this.saveHighScore();
        
        // Play sound effect (simulated)
        this.playSound('gameOver');
    }
    
    saveHighScore() {
        // Get existing scores or initialize
        let scores = JSON.parse(localStorage.getItem('cosmicSerpentScores') || '[]');
        
        // Add new score
        scores.push({
            score: this.score,
            level: this.level,
            date: new Date().toISOString().split('T')[0]
        });
        
        // Sort scores (descending) and keep top 10
        scores.sort((a, b) => b.score - a.score);
        scores = scores.slice(0, 10);
        
        // Save back to localStorage
        localStorage.setItem('cosmicSerpentScores', JSON.stringify(scores));
    }
    
    loadHighScores() {
        const scores = JSON.parse(localStorage.getItem('cosmicSerpentScores') || '[]');
        const scoresList = document.getElementById('scores-list');
        scoresList.innerHTML = '';
        
        scores.forEach((score, index) => {
            const li = document.createElement('li');
            li.innerHTML = `<strong>${index + 1}.</strong> ${score.score} pts (Lvl ${score.level}) - ${score.date}`;
            scoresList.appendChild(li);
        });
    }
    
    render() {
        // Update Three.js scene
        this.updateThreeScene();
        
        // Clear main canvas
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        this.ctx.fillRect(0, 0, this.width, this.height);
        
        // Draw background stars
        this.drawStars();
        
        if (this.gameState === 'playing' || this.gameState === 'paused') {
            // Draw snake trail
            this.drawSnakeTrail();
            
            // Draw snake
            this.drawSnake();
            
            // Draw apple
            this.drawApple();
            
            // Draw comet mode effect if active
            if (this.cometMode) {
                this.drawCometEffect();
            }
        }
    }
    
    updateThreeScene() {
        // Rotate stars for parallax effect
        this.stars3D.rotation.x += 0.0005;
        this.stars3D.rotation.y += 0.0005;
        
        // Render Three.js scene
        this.renderer.render(this.scene, this.camera);
    }
    
    drawStars() {
        // Draw stars with parallax effect
        this.stars.forEach(star => {
            // Move stars based on game state (faster when in comet mode)
            star.y += star.speed * (this.cometMode ? 2 : 1);
            
            // Reset star if it goes off screen
            if (star.y > this.height) {
                star.y = 0;
                star.x = Math.random() * this.width;
            }
            
            // Draw star
            this.ctx.beginPath();
            this.ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            this.ctx.fillStyle = `rgba(255, 255, 255, ${star.opacity})`;
            this.ctx.fill();
            
            // Add pulsing effect to some stars
            if (Math.random() < 0.01) {
                star.opacity = Math.random() * 0.8 + 0.2;
            }
        });
    }
    

    
    drawSnakeTrail() {
        this.snakeTrail.forEach((segment, index) => {
            const alpha = segment.life / 20;
            const size = this.gridSize * 0.8 * (segment.life / 20);
            
            this.ctx.globalAlpha = alpha * 0.5;
            
            // Create gradient for trail
            const gradient = this.ctx.createRadialGradient(
                segment.x + this.gridSize / 2, 
                segment.y + this.gridSize / 2, 0,
                segment.x + this.gridSize / 2, 
                segment.y + this.gridSize / 2, this.gridSize
            );
            
            gradient.addColorStop(0, `rgba(0, 255, 255, ${alpha})`);
            gradient.addColorStop(1, 'transparent');
            
            this.ctx.fillStyle = gradient;
            this.ctx.fillRect(
                segment.x + (this.gridSize - size) / 2,
                segment.y + (this.gridSize - size) / 2,
                size, size
            );
        });
        
        this.ctx.globalAlpha = 1;
    }
    
    drawSnake() {
        // Draw each segment of the snake
        this.snake.forEach((segment, index) => {
            // Head is different from body
            if (index === 0) {
                // Draw head with 3D effect and holographic texture
                this.drawSnakeHead(segment.x, segment.y);
            } else {
                // Draw body segment with holographic texture
                this.drawSnakeSegment(segment.x, segment.y, index);
            }
        });
    }
    
    drawSnakeHead(x, y) {
        // Create gradient for head with more vibrant cosmic colors
        const gradient = this.ctx.createRadialGradient(
            x + this.gridSize / 2, y + this.gridSize / 2, 0,
            x + this.gridSize / 2, y + this.gridSize / 2, this.gridSize
        );
        
        // Different color based on comet mode
        if (this.cometMode) {
            gradient.addColorStop(0, '#ff00ff');
            gradient.addColorStop(0.5, '#ff0080');
            gradient.addColorStop(1, '#800080');
        } else {
            gradient.addColorStop(0, '#00ffff');
            gradient.addColorStop(0.5, '#00aaff');
            gradient.addColorStop(1, '#008080');
        }
        
        // Draw head with rounded corners
        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.roundRect(x, y, this.gridSize, this.gridSize, 5);
        this.ctx.fill();
        
        // Add multiple glow effects
        this.ctx.shadowColor = this.cometMode ? '#ff00ff' : '#00ffff';
        this.ctx.shadowBlur = 20;
        this.ctx.fill();
        
        // Inner glow
        this.ctx.shadowBlur = 10;
        this.ctx.shadowColor = this.cometMode ? '#ff80ff' : '#80ffff';
        this.ctx.fill();
        
        this.ctx.shadowBlur = 0;
        
        // Draw eyes with glow
        const eyeSize = this.gridSize / 5;
        
        // Determine eye positions based on direction
        let leftEyeX, leftEyeY, rightEyeX, rightEyeY;
        
        switch(true) {
            case this.direction.x === 1: // Moving right
                leftEyeX = x + this.gridSize * 0.7;
                leftEyeY = y + this.gridSize * 0.3;
                rightEyeX = x + this.gridSize * 0.7;
                rightEyeY = y + this.gridSize * 0.7;
                break;
            case this.direction.x === -1: // Moving left
                leftEyeX = x + this.gridSize * 0.3;
                leftEyeY = y + this.gridSize * 0.3;
                rightEyeX = x + this.gridSize * 0.3;
                rightEyeY = y + this.gridSize * 0.7;
                break;
            case this.direction.y === 1: // Moving down
                leftEyeX = x + this.gridSize * 0.3;
                leftEyeY = y + this.gridSize * 0.7;
                rightEyeX = x + this.gridSize * 0.7;
                rightEyeY = y + this.gridSize * 0.7;
                break;
            case this.direction.y === -1: // Moving up
                leftEyeX = x + this.gridSize * 0.3;
                leftEyeY = y + this.gridSize * 0.3;
                rightEyeX = x + this.gridSize * 0.7;
                rightEyeY = y + this.gridSize * 0.3;
                break;
        }
        
        // Draw eye whites with glow
        this.ctx.shadowColor = '#ffffff';
        this.ctx.shadowBlur = 5;
        this.ctx.fillStyle = '#ffffff';
        this.ctx.beginPath();
        this.ctx.arc(leftEyeX, leftEyeY, eyeSize * 0.8, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.beginPath();
        this.ctx.arc(rightEyeX, rightEyeY, eyeSize * 0.8, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Draw pupils
        this.ctx.shadowBlur = 0;
        this.ctx.fillStyle = '#000';
        this.ctx.beginPath();
        this.ctx.arc(leftEyeX, leftEyeY, eyeSize * 0.4, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.beginPath();
        this.ctx.arc(rightEyeX, rightEyeY, eyeSize * 0.4, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Add pupil highlights
        this.ctx.fillStyle = '#fff';
        this.ctx.beginPath();
        this.ctx.arc(leftEyeX - eyeSize * 0.15, leftEyeY - eyeSize * 0.15, eyeSize * 0.15, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.beginPath();
        this.ctx.arc(rightEyeX - eyeSize * 0.15, rightEyeY - eyeSize * 0.15, eyeSize * 0.15, 0, Math.PI * 2);
        this.ctx.fill();
    }
    
    drawSnakeSegment(x, y, index) {
        // Create gradient for body segment with cosmic patterns
        const gradient = this.ctx.createLinearGradient(
            x, y, x + this.gridSize, y + this.gridSize
        );
        
        // Different colors based on position in snake and comet mode
        if (this.cometMode) {
            const hue = (index * 10) % 360;
            gradient.addColorStop(0, `hsl(${hue}, 100%, 50%)`);
            gradient.addColorStop(0.5, `hsl(${(hue + 30) % 360}, 100%, 60%)`);
            gradient.addColorStop(1, `hsl(${(hue + 60) % 360}, 100%, 30%)`);
        } else {
            const hue = 180 + (index % 10) * 5; // Blue-green range
            gradient.addColorStop(0, `hsl(${hue}, 100%, 50%)`);
            gradient.addColorStop(0.5, `hsl(${(hue + 15) % 360}, 100%, 60%)`);
            gradient.addColorStop(1, `hsl(${(hue + 30) % 360}, 100%, 30%)`);
        }
        
        // Draw segment with rounded corners
        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.roundRect(x, y, this.gridSize, this.gridSize, 3);
        this.ctx.fill();
        
        // Add multiple glow effects
        this.ctx.shadowColor = this.cometMode ? '#ff00ff' : '#00ffff';
        this.ctx.shadowBlur = 15;
        this.ctx.fill();
        
        // Inner glow
        this.ctx.shadowBlur = 5;
        this.ctx.shadowColor = this.cometMode ? '#ff80ff' : '#80ffff';
        this.ctx.fill();
        
        this.ctx.shadowBlur = 0;
        
        // Add cosmic pattern inside segment
        this.ctx.globalAlpha = 0.3;
        this.ctx.strokeStyle = this.cometMode ? '#ffffff' : '#aaffff';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(
            x + this.gridSize / 2, 
            y + this.gridSize / 2, 
            this.gridSize / 4, 
            0, 
            Math.PI * 2
        );
        this.ctx.stroke();
        
        // Add small cosmic dots
        this.ctx.globalAlpha = 0.5;
        this.ctx.beginPath();
        this.ctx.arc(
            x + this.gridSize * 0.25, 
            y + this.gridSize * 0.25, 
            this.gridSize / 8, 
            0, 
            Math.PI * 2
        );
        this.ctx.fill();
        
        this.ctx.beginPath();
        this.ctx.arc(
            x + this.gridSize * 0.75, 
            y + this.gridSize * 0.75, 
            this.gridSize / 8, 
            0, 
            Math.PI * 2
        );
        this.ctx.fill();
        
        this.ctx.globalAlpha = 1;
    }
    
    drawApple() {
        // Create radial gradient for apple with cosmic effects
        const gradient = this.ctx.createRadialGradient(
            this.apple.x + this.gridSize / 2, 
            this.apple.y + this.gridSize / 2, 0,
            this.apple.x + this.gridSize / 2, 
            this.apple.y + this.gridSize / 2, this.gridSize
        );
        
        // Apple color (red in normal mode, different in comet mode)
        if (this.cometMode) {
            // Yellow cosmic apple during comet mode
            gradient.addColorStop(0, '#ffff00'); // Center bright
            gradient.addColorStop(0.5, '#ffaa00'); // Middle
            gradient.addColorStop(1, '#806000'); // Edge darker
        } else {
            // Red cosmic apple in normal mode
            gradient.addColorStop(0, '#ff3300'); // Center bright
            gradient.addColorStop(0.5, '#ff1100'); // Middle
            gradient.addColorStop(1, '#800000'); // Edge darker
        }
        
        // Draw apple with multiple glow effects
        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(
            this.apple.x + this.gridSize / 2,
            this.apple.y + this.gridSize / 2,
            this.gridSize / 2,
            0, Math.PI * 2
        );
        this.ctx.fill();
        
        // Add multiple glow effects
        this.ctx.shadowColor = this.cometMode ? '#ffff00' : '#ff3300';
        this.ctx.shadowBlur = 20;
        this.ctx.fill();
        
        // Inner glow
        this.ctx.shadowBlur = 10;
        this.ctx.shadowColor = this.cometMode ? '#ffffff' : '#ff8800';
        this.ctx.fill();
        
        this.ctx.shadowBlur = 0;
        
        // Add cosmic ring around apple
        this.ctx.strokeStyle = this.cometMode ? '#ffffff' : '#aaffff';
        this.ctx.lineWidth = 2;
        this.ctx.globalAlpha = 0.5;
        this.ctx.beginPath();
        this.ctx.arc(
            this.apple.x + this.gridSize / 2,
            this.apple.y + this.gridSize / 2,
            this.gridSize / 2 + 3,
            0, Math.PI * 2
        );
        this.ctx.stroke();
        
        // Add sparkle effect
        this.ctx.globalAlpha = 0.8;
        this.ctx.fillStyle = '#ffffff';
        this.ctx.beginPath();
        this.ctx.arc(
            this.apple.x + this.gridSize * 0.6,
            this.apple.y + this.gridSize * 0.4,
            this.gridSize / 6,
            0, Math.PI * 2
        );
        this.ctx.fill();
        
        this.ctx.globalAlpha = 1;
    }
    
    drawCometEffect() {
        // Draw a subtle blur effect when in comet mode
        this.ctx.filter = 'blur(2px)';
        this.ctx.fillStyle = 'rgba(255, 0, 255, 0.1)';
        this.ctx.fillRect(0, 0, this.width, this.height);
        this.ctx.filter = 'none';
    }
    
    gameLoop(timestamp) {
        if (!this.lastTime) this.lastTime = timestamp;
        const deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;
        
        // Update game state (with interpolation for smooth movement)
        this.update();
        
        // Render everything
        this.render();
        
        // Maintain 60 FPS
        requestAnimationFrame((ts) => this.gameLoop(ts));
    }
}

// Initialize the game when the page loads
window.addEventListener('load', () => {
    const game = new CosmicSerpentGame();
});