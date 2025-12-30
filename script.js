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
        // Create a minimal Three.js scene for background effects with proper WebGL initialization
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, this.width / this.height, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({  
            antialias: true,  
            alpha: true,  
            powerPreference: "high-performance",
            failIfMajorPerformanceCaveat: false,
            preserveDrawingBuffer: true
        });
        
        // Check WebGL availability
        if (!this.renderer.capabilities.isWebGLAvailable()) {
            console.error("WebGL is not available. Falling back to canvas renderer.");
            // Show fallback message
            const fallbackMsg = document.createElement('div');
            fallbackMsg.id = 'webgl-fallback';
            fallbackMsg.innerHTML = 'Your browser does not support WebGL. Please update Chrome/Firefox!';
            fallbackMsg.style.position = 'absolute';
            fallbackMsg.style.top = '50%';
            fallbackMsg.style.left = '50%';
            fallbackMsg.style.transform = 'translate(-50%, -50%)';
            fallbackMsg.style.color = '#ff0000';
            fallbackMsg.style.fontSize = '1.5rem';
            fallbackMsg.style.textAlign = 'center';
            fallbackMsg.style.zIndex = '1000';
            fallbackMsg.style.textShadow = '0 0 10px #ff0000';
            document.getElementById('game-container').appendChild(fallbackMsg);
            return;
        }
        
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
        // Create loading manager to ensure all assets are loaded before starting the game
        this.loadingManager = new THREE.LoadingManager();
        this.loadingManager.onLoad = () => {
            console.log("All assets loaded successfully");
            this.assetsLoaded = true;
            // Enable start button only after assets are loaded
            const startButton = document.getElementById('start-btn');
            if (startButton) {
                startButton.disabled = false;
                startButton.addEventListener('click', () => this.safelyStartGame());
            }
        };
        this.loadingManager.onError = (url) => {
            console.error("Asset loading error:", url);
            this.showCorruptedAssetError(url);
        };

        // Since we're not loading external assets, we'll trigger the loading completion immediately
        // In a real implementation, this would happen after actual assets are loaded
        setTimeout(() => {
            this.loadingManager.onLoad();
        }, 100); // Small delay to ensure everything is initialized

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
        
        // Load high scores
        this.loadHighScores();
        
        // Start game loop (but game won't start until assets are loaded)
        this.gameLoop();
        
        // Initialize heartbeat system for freeze detection
        this.initHeartbeatSystem();
    }
    
    initHeartbeatSystem() {
        // Initialize heartbeat for freeze detection
        this.lastHeartbeat = Date.now();
        setInterval(() => {
            if (Date.now() - this.lastHeartbeat > 3000) { // 3 seconds timeout
                console.warn("Game appears frozen, attempting recovery...");
                this.forceRecoverFromFreeze();
            }
        }, 100); // Check every 100ms
    }
    
    forceRecoverFromFreeze() {
        console.log("Recovering from freeze...");
        // Reset game state without reloading page
        this.gameState = 'start';
        document.getElementById('start-screen').classList.remove('hidden');
        document.getElementById('pause-screen').classList.add('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
        this.lastHeartbeat = Date.now();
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
        // Initialize snake in the center of the screen with physics-based movement
        const startX = this.width / 2;
        const startY = this.height / 2;
        
        // Initialize snake with circular segments and physics properties
        this.snake = [];
        const initialLength = 10;
        for (let i = 0; i < initialLength; i++) {
            this.snake.push({
                x: startX - i * 15, // 15px spacing between segments
                y: startY,
                radius: 10 - i * 0.2, // Slightly smaller towards tail
                angle: 0,
                targetX: startX - i * 15,
                targetY: startY
            });
        }
        
        // Set initial movement direction (radians)
        this.snakeAngle = 0;
        this.targetAngle = 0;
        this.snakeSpeed = 120; // pixels per second
        this.turnSpeed = 5 * Math.PI / 180; // 5 degrees per frame at 60fps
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
        // Keyboard controls - now using angles for physics-based movement
        document.addEventListener('keydown', (e) => {
            switch(e.key) {
                case 'ArrowUp':
                case 'w':
                case 'W':
                    this.targetAngle = -Math.PI / 2; // 270 degrees (up)
                    break;
                case 'ArrowDown':
                case 's':
                case 'S':
                    this.targetAngle = Math.PI / 2; // 90 degrees (down)
                    break;
                case 'ArrowLeft':
                case 'a':
                case 'A':
                    this.targetAngle = Math.PI; // 180 degrees (left)
                    break;
                case 'ArrowRight':
                case 'd':
                case 'D':
                    this.targetAngle = 0; // 0 degrees (right)
                    break;
                case ' ':
                    // 180-degree turn on spacebar
                    this.targetAngle = (this.snakeAngle + Math.PI) % (2 * Math.PI);
                    break;
                case 'Shift':
                    // 180-degree turn on shift
                    this.targetAngle = (this.snakeAngle + Math.PI) % (2 * Math.PI);
                    break;
            }
        });
        
        // Button event listeners
        const startButton = document.getElementById('start-btn');
        if (startButton) {
            startButton.disabled = true; // Disable until assets are loaded
            // The actual click handler will be added when assets are loaded
        }
        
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
        
        // Mouse movement controls for more intuitive control
        this.canvas.addEventListener('mousemove', (e) => {
            if (this.gameState !== 'playing') return;
            
            // Calculate position relative to canvas
            const rect = this.canvas.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            
            // Calculate angle from snake head to mouse position
            const head = this.snake[0];
            const dx = mouseX - head.x;
            const dy = mouseY - head.y;
            const angleToMouse = Math.atan2(dy, dx);
            
            // Set target angle to point towards mouse
            this.targetAngle = angleToMouse;
        });
        
        // Window resize
        window.addEventListener('resize', () => {
            this.width = window.innerWidth;
            this.height = window.innerHeight;
            this.canvas.width = this.width;
            this.canvas.height = this.height;
        });
    }
    
    safelyStartGame() {
        try {
            // Update heartbeat to show the game is responsive
            this.lastHeartbeat = Date.now();
            
            // Switch to gameplay scene
            this.startGame();
        } catch (e) {
            console.error(e);
            // Log error to dev console for analysis
            this.logToDevConsole(e);
            // Show recovery screen
            this.showRecoveryScreen("Ошибка инициализации. Перезагрузите страницу.");
        }
    }
    
    logToDevConsole(error) {
        // Send error to server for analysis (in a real implementation)
        console.log("Error logged for analysis:", error);
    }
    
    showRecoveryScreen(message) {
        // Show recovery screen with options
        const recoveryScreen = document.createElement('div');
        recoveryScreen.id = 'recovery-screen';
        recoveryScreen.innerHTML = `
            <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(0, 0, 30, 0.9); padding: 30px; border: 2px solid #ff0000; border-radius: 10px; text-align: center; z-index: 1000; box-shadow: 0 0 30px rgba(255, 0, 0, 0.5);">
                <h2 style="color: #ff5555; margin-bottom: 20px;">NEURAL LINK ERROR</h2>
                <p style="color: #aaf; margin-bottom: 20px;">${message}</p>
                <p style="color: #ff5555; margin-bottom: 20px;">Code: ERR_GL_INIT_TIMEOUT</p>
                <button id="restart-scene-btn" class="cosmic-btn" style="margin: 5px;">RESTART SCENE</button>
                <button id="safe-mode-btn" class="cosmic-btn" style="margin: 5px;">SAFE MODE</button>
                <button id="debug-mode-btn" class="cosmic-btn" style="margin: 5px;">DEBUG</button>
            </div>
        `;
        document.getElementById('game-container').appendChild(recoveryScreen);
        
        document.getElementById('restart-scene-btn').addEventListener('click', () => {
            this.restartScene();
        });
        
        document.getElementById('safe-mode-btn').addEventListener('click', () => {
            localStorage.setItem('useSafeMode', 'true');
            location.reload();
        });
        
        document.getElementById('debug-mode-btn').addEventListener('click', () => {
            this.enableDebugMode();
        });
    }
    
    restartScene() {
        // Remove recovery screen
        const recoveryScreen = document.getElementById('recovery-screen');
        if (recoveryScreen) recoveryScreen.remove();
        
        // Reset game state
        this.gameState = 'start';
        document.getElementById('start-screen').classList.remove('hidden');
        document.getElementById('pause-screen').classList.add('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
    }
    
    enableDebugMode() {
        // Enable debug mode with real-time information
        const debugInfo = document.createElement('div');
        debugInfo.id = 'debug-info';
        debugInfo.innerHTML = `
            <div style="position: absolute; bottom: 10px; left: 10px; background: rgba(0, 0, 0, 0.7); color: #00ff00; padding: 10px; font-family: monospace; font-size: 12px; z-index: 1000; border: 1px solid #00ff00;">
                <div>DEBUG MODE ACTIVE</div>
                <div id="fps-counter">FPS: 0</div>
                <div id="asset-status">Assets: Loading...</div>
                <div id="gpu-info">GPU: ${navigator.vendor || 'Unknown'}</div>
                <div id="memory-info">Memory: Unknown</div>
                <button id="reset-engine-btn" style="margin-top: 10px; background: #330000; color: #ff5555; border: 1px solid #ff0000; padding: 5px 10px;">RESET ENGINE</button>
            </div>
        `;
        document.getElementById('game-container').appendChild(debugInfo);
        
        document.getElementById('reset-engine-btn').addEventListener('click', () => {
            localStorage.clear();
            location.reload();
        });
        
        // Update debug info periodically
        setInterval(() => {
            if (this.lastFrameTime) {
                const fps = Math.round(1000 / (performance.now() - this.lastFrameTime));
                document.getElementById('fps-counter').textContent = `FPS: ${fps}`;
            }
            
            if (this.assetsLoaded) {
                document.getElementById('asset-status').textContent = 'Assets: 10/10 loaded';
            }
        }, 1000);
    }
    
    showCorruptedAssetError(url) {
        console.error("Corrupted asset error:", url);
        // In a real implementation, this would show a user-friendly message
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
    
    update(currentTime) {
        if (this.gameState !== 'playing') return;
        
        // Calculate delta time for smooth movement
        if (!this.lastTime) this.lastTime = currentTime;
        const deltaTime = (currentTime - this.lastTime) / 1000; // Convert to seconds
        this.lastTime = currentTime;
        
        // Update direction with smooth turning
        this.updateDirection(deltaTime);
        
        // Update snake physics
        this.updateSnakePhysics(deltaTime);
        
        // Check for collision with apple
        const head = this.snake[0];
        const dx = head.x - this.apple.x;
        const dy = head.y - this.apple.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const collisionDistance = head.radius + 10; // Apple radius is 10
        
        if (distance < collisionDistance) {
            // Eat apple
            this.score += this.cometMode ? 50 : 10; // Extra points in comet mode
            this.applesEaten++;
            
            // Activate comet mode after 5 apples
            if (this.applesEaten >= 5) {
                this.activateCometMode();
                this.applesEaten = 0; // Reset counter
            }
            
            // Increase level every 100 points
            if (this.score > 0 && this.score % 100 === 0) {
                this.level++;
                this.updateScore();
                this.playSound('levelUp');
            }
            
            this.updateScore();
            this.placeApple();
            
            // Add a new segment to the snake
            const tail = this.snake[this.snake.length - 1];
            this.snake.push({
                x: tail.x,
                y: tail.y,
                radius: Math.max(5, tail.radius * 0.98), // Slightly smaller but with minimum size
                angle: tail.angle,
                targetX: tail.x,
                targetY: tail.y
            });
            
            // Add particles for apple collection
            this.createCollectionParticles(head.x, head.y);
            
            // Play sound effect
            this.playSound('eat');
        }
        
        // Check for collisions
        if (this.checkCollision()) {
            this.gameOver();
            return;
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
    
    updateDirection(deltaTime) {
        // Smoothly change direction toward target angle
        let angleDiff = this.targetAngle - this.snakeAngle;
        // Normalize angle difference to [-PI, PI]
        while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
        while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
        
        // Rotate at a fixed rate (turnSpeed per frame adjusted for actual frame rate)
        const maxTurn = this.turnSpeed * 60 * deltaTime; // Adjust for actual frame rate
        if (Math.abs(angleDiff) > maxTurn) {
            this.snakeAngle += angleDiff > 0 ? maxTurn : -maxTurn;
        } else {
            this.snakeAngle = this.targetAngle;
        }
        
        // Normalize snakeAngle to [0, 2PI]
        while (this.snakeAngle < 0) this.snakeAngle += 2 * Math.PI;
        while (this.snakeAngle >= 2 * Math.PI) this.snakeAngle -= 2 * Math.PI;
    }
    
    updateSnakePhysics(deltaTime) {
        // Move head based on current angle
        const head = this.snake[0];
        const moveDistance = this.snakeSpeed * deltaTime;
        head.x += Math.cos(this.snakeAngle) * moveDistance;
        head.y += Math.sin(this.snakeAngle) * moveDistance;
        head.angle = this.snakeAngle;
        
        // Update body segments using a follow-the-leader approach with physics
        for (let i = 1; i < this.snake.length; i++) {
            const segment = this.snake[i];
            const prevSegment = this.snake[i-1];
            
            // Calculate desired position (following the previous segment)
            const dx = prevSegment.x - segment.x;
            const dy = prevSegment.y - segment.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const segmentDistance = 15; // Distance between segments (was 15px in init)
            
            if (distance > segmentDistance) {
                // Move towards the previous segment with some easing
                const ratio = segmentDistance / distance;
                const targetX = prevSegment.x - dx * ratio;
                const targetY = prevSegment.y - dy * ratio;
                
                // Apply easing for smooth movement
                segment.x += (targetX - segment.x) * 0.3;
                segment.y += (targetY - segment.y) * 0.3;
            }
            
            // Update segment angle to follow the direction
            segment.angle = Math.atan2(dy, dx);
        }
    }
    
    activateCometMode() {
        this.cometMode = true;
        this.cometModeTimer = 1200; // 20 seconds at 60fps (20 * 60)
        
        // Add special particles
        for (let i = 0; i < 50; i++) {
            // Create PixiJS particle
            const particle = new PIXI.Graphics();
            const size = Math.random() * 4 + 2;
            const hue = Math.random() * 60 + 280; // Purple to blue range
            const color = PIXI.utils.rgb2hex([Math.random(), 1, 0.7]); // HSL to RGB conversion
            
            particle.beginFill(color);
            particle.drawCircle(0, 0, size);
            particle.endFill();
            
            particle.x = this.snake[0].x;
            particle.y = this.snake[0].y;
            particle.alpha = 1;
            particle.speedX = (Math.random() - 0.5) * 4;
            particle.speedY = (Math.random() - 0.5) * 4;
            particle.life = 60;
            particle.maxLife = 60;
            
            this.particleContainer.addChild(particle);
        }
    }
    
    checkCollision() {
        const head = this.snake[0];
        
        // Calculate boundary dimensions (85% of screen with 7.5% offset on each side)
        const boundaryOffsetX = this.width * 0.075;
        const boundaryOffsetY = this.height * 0.075;
        const boundaryWidth = this.width * 0.85;
        const boundaryHeight = this.height * 0.85;
        
        // Boundary collision with warning when approaching
        if (head.x < boundaryOffsetX + 20 || head.x > boundaryOffsetX + boundaryWidth - 20 || 
            head.y < boundaryOffsetY + 20 || head.y > boundaryOffsetY + boundaryHeight - 20) {
            
            // Check if actually outside the boundary
            if (head.x < boundaryOffsetX || head.x > boundaryOffsetX + boundaryWidth || 
                head.y < boundaryOffsetY || head.y > boundaryOffsetY + boundaryHeight) {
                return true;
            }
        }
        
        // Self collision (skip first few segments to avoid false collisions)
        for (let i = 4; i < this.snake.length; i++) {
            const segment = this.snake[i];
            const dx = head.x - segment.x;
            const dy = head.y - segment.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const collisionDistance = head.radius + segment.radius;
            
            if (distance < collisionDistance) {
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
            // Draw neon boundaries
            this.drawBoundaries();
            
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
                this.drawSnakeHead(segment.x, segment.y, segment.radius, segment.angle);
            } else {
                // Draw body segment with holographic texture
                this.drawSnakeSegment(segment.x, segment.y, index, segment.radius);
            }
        });
    }
    
    drawSnakeHead(x, y, radius, angle) {
        // Create gradient for head with more vibrant cosmic colors
        const gradient = this.ctx.createRadialGradient(
            x, y, 0,
            x, y, radius
        );
        
        // Different color based on comet mode
        if (this.cometMode) {
            gradient.addColorStop(0, '#ff00f7');
            gradient.addColorStop(0.5, '#7b2cff');
            gradient.addColorStop(1, '#4a0080');
        } else {
            gradient.addColorStop(0, '#00f3ff');
            gradient.addColorStop(0.5, '#0088cc');
            gradient.addColorStop(1, '#005599');
        }
        
        // Draw head as a circle
        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Add multiple glow effects
        this.ctx.shadowColor = this.cometMode ? '#ff00f7' : '#00f3ff';
        this.ctx.shadowBlur = 20;
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Inner glow
        this.ctx.shadowBlur = 10;
        this.ctx.shadowColor = this.cometMode ? '#ff80ff' : '#80ffff';
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.shadowBlur = 0;
        
        // Draw eyes with direction-based positioning
        const eyeOffsetX = Math.cos(angle) * radius * 0.5;
        const eyeOffsetY = Math.sin(angle) * radius * 0.5;
        
        // Position eyes based on angle
        const leftEyeX = x + eyeOffsetX * 0.7 - Math.cos(angle + Math.PI/2) * radius * 0.3;
        const leftEyeY = y + eyeOffsetY * 0.7 - Math.sin(angle + Math.PI/2) * radius * 0.3;
        
        const rightEyeX = x + eyeOffsetX * 0.7 - Math.cos(angle - Math.PI/2) * radius * 0.3;
        const rightEyeY = y + eyeOffsetY * 0.7 - Math.sin(angle - Math.PI/2) * radius * 0.3;
        
        // Draw eye whites with glow
        this.ctx.shadowColor = '#ffffff';
        this.ctx.shadowBlur = 5;
        this.ctx.fillStyle = '#ffffff';
        this.ctx.beginPath();
        this.ctx.arc(leftEyeX, leftEyeY, radius * 0.2, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.beginPath();
        this.ctx.arc(rightEyeX, rightEyeY, radius * 0.2, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Draw pupils
        this.ctx.shadowBlur = 0;
        this.ctx.fillStyle = '#000';
        this.ctx.beginPath();
        this.ctx.arc(leftEyeX - radius * 0.05, leftEyeY - radius * 0.05, radius * 0.1, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.beginPath();
        this.ctx.arc(rightEyeX - radius * 0.05, rightEyeY - radius * 0.05, radius * 0.1, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Add pupil highlights
        this.ctx.fillStyle = '#fff';
        this.ctx.beginPath();
        this.ctx.arc(leftEyeX - radius * 0.05, leftEyeY - radius * 0.05, radius * 0.05, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.beginPath();
        this.ctx.arc(rightEyeX - radius * 0.05, rightEyeY - radius * 0.05, radius * 0.05, 0, Math.PI * 2);
        this.ctx.fill();
    }
    
    drawSnakeSegment(x, y, index, radius) {
        // Create radial gradient for body segment with cosmic patterns
        const gradient = this.ctx.createRadialGradient(
            x, y, 0,
            x, y, radius
        );
        
        // Different colors based on position in snake and comet mode
        if (this.cometMode) {
            const hue = (index * 10) % 360;
            gradient.addColorStop(0, `hsl(${hue}, 100%, 70%)`);
            gradient.addColorStop(0.5, `hsl(${(hue + 30) % 360}, 100%, 60%)`);
            gradient.addColorStop(1, `hsl(${(hue + 60) % 360}, 100%, 30%)`);
        } else {
            const hue = 180 + (index % 10) * 5; // Blue-green range
            gradient.addColorStop(0, `hsl(${hue}, 100%, 70%)`);
            gradient.addColorStop(0.5, `hsl(${(hue + 15) % 360}, 100%, 60%)`);
            gradient.addColorStop(1, `hsl(${(hue + 30) % 360}, 100%, 30%)`);
        }
        
        // Draw segment as a circle
        this.ctx.fillStyle = gradient;
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Add multiple glow effects
        this.ctx.shadowColor = this.cometMode ? '#ff00ff' : '#00ffff';
        this.ctx.shadowBlur = 15;
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Inner glow
        this.ctx.shadowBlur = 5;
        this.ctx.shadowColor = this.cometMode ? '#ff80ff' : '#80ffff';
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
        
        this.ctx.shadowBlur = 0;
        
        // Add cosmic pattern inside segment
        this.ctx.globalAlpha = 0.3;
        this.ctx.strokeStyle = this.cometMode ? '#ffffff' : '#aaffff';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(
            x, 
            y, 
            radius * 0.6, 
            0, 
            Math.PI * 2
        );
        this.ctx.stroke();
        
        // Add small cosmic dots
        this.ctx.globalAlpha = 0.5;
        this.ctx.beginPath();
        this.ctx.arc(
            x - radius * 0.4, 
            y - radius * 0.4, 
            radius * 0.15, 
            0, 
            Math.PI * 2
        );
        this.ctx.fill();
        
        this.ctx.beginPath();
        this.ctx.arc(
            x + radius * 0.4, 
            y + radius * 0.4, 
            radius * 0.15, 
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
        // Update heartbeat to show the game is responsive
        this.lastHeartbeat = Date.now();
        this.lastFrameTime = timestamp;
        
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
    // Check if we should use safe mode
    const useSafeMode = localStorage.getItem('useSafeMode') === 'true';
    
    if (useSafeMode) {
        // Apply safe mode settings
        console.log("Safe mode activated");
        // Reduce visual effects for performance
    }
    
    const game = new CosmicSerpentGame();
});