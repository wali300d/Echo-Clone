import { EntityType, WeaponType, Vector2D, CloneProfile, TelemetryData, PickupType } from './types';
import { distance, normalize, angleBetween, checkCollision, randomRange } from './utils';

export abstract class Entity {
  id: string = Math.random().toString(36).substring(7);
  pos: Vector2D = { x: 0, y: 0 };
  vel: Vector2D = { x: 0, y: 0 };
  radius: number = 10;
  health: number = 100;
  maxHealth: number = 100;
  dead: boolean = false;
  color: string = '#fff';
  type: EntityType = EntityType.PARTICLE;

  abstract update(dt: number, engine: Engine): void;
  abstract draw(ctx: CanvasRenderingContext2D): void;
}

export class Projectile extends Entity {
  type = EntityType.PROJECTILE;
  ownerId: string;
  damage: number = 20;

  constructor(pos: Vector2D, angle: number, ownerId: string, color: string, speed: number = 600) {
    super();
    this.pos = { ...pos };
    this.vel = { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
    this.ownerId = ownerId;
    this.radius = 6;
    this.color = color;
  }

  update(dt: number, engine: Engine) {
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;

    if (this.pos.x < 0 || this.pos.x > engine.width || this.pos.y < 0 || this.pos.y > engine.height) {
      this.dead = true;
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.shadowBlur = 15;
    ctx.shadowColor = this.color;
    ctx.fillStyle = '#fff'; // White core
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, this.radius - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

export class Particle extends Entity {
  life: number = 1;
  fadeSpeed: number = 1.5;

  constructor(pos: Vector2D, color: string) {
    super();
    this.pos = { ...pos };
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 200;
    this.vel = { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed };
    this.color = color;
    this.radius = Math.random() * 3 + 1;
  }

  update(dt: number) {
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.life -= this.fadeSpeed * dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = this.life;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export class Pickup extends Entity {
  type = EntityType.PICKUP;
  pickupType: PickupType;
  life: number = 8; // Seconds it stays on screen

  constructor(pos: Vector2D, pickupType: PickupType) {
    super();
    this.pos = { ...pos };
    this.pickupType = pickupType;
    this.radius = 12;
    this.color = pickupType === PickupType.HEALTH ? '#FF3366' : '#FFD700';
  }

  update(dt: number) {
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D) {
    const bob = Math.sin(Date.now() * 0.01) * 5;
    const alpha = this.life < 2 ? this.life / 2 : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowBlur = 15;
    ctx.shadowColor = this.color;
    
    // Outer glow/ring
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.pos.x, this.pos.y + bob, this.radius + 4, 0, Math.PI * 2);
    ctx.stroke();

    // Box
    ctx.fillStyle = this.color;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(this.pos.x - this.radius, this.pos.y - this.radius + bob, this.radius * 2, this.radius * 2, 6);
    } else {
      ctx.arc(this.pos.x, this.pos.y + bob, this.radius, 0, Math.PI * 2);
    }
    ctx.fill();

    // Icon
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.pickupType === PickupType.HEALTH ? '+' : 'W', this.pos.x, this.pos.y + bob);
    
    ctx.restore();
  }
}

export class Player extends Entity {
  type = EntityType.PLAYER;
  speed: number = 300;
  weapon: WeaponType = WeaponType.SMG;
  weaponLevel: number = 1;
  survivalTime: number = 0;
  fireTimer: number = 0;
  dashCooldown: number = 0;
  isDashing: boolean = false;
  dashTimer: number = 0;

  telemetry: TelemetryData = {
    movementHeatmap: [],
    shotPositions: [],
    hitsTaken: 0,
    enemiesKilled: 0,
    preferredWeapon: WeaponType.SMG,
    dashCount: 0,
    averageSpeed: 0,
  };

  constructor(width: number, height: number) {
    super();
    this.pos = { x: width / 2, y: height / 2 };
    this.radius = 18;
    this.color = '#4DFFC9'; // Minty neon
    this.telemetry.preferredWeapon = this.weapon;
  }

  update(dt: number, engine: Engine) {
    if (this.dead) return;

    // Movement
    if (this.dashTimer > 0) {
      const dashDir = normalize(this.vel);
      this.pos.x += dashDir.x * 1000 * dt;
      this.pos.y += dashDir.y * 1000 * dt;
      this.dashTimer -= dt;
      if (this.dashTimer <= 0) this.isDashing = false;
    } else {
      const move = engine.getInput();
      this.vel = { x: move.x * this.speed, y: move.y * this.speed };
      this.pos.x += this.vel.x * dt;
      this.pos.y += this.vel.y * dt;

      if (move.dash && this.dashCooldown <= 0 && (move.x !== 0 || move.y !== 0)) {
        this.isDashing = true;
        this.dashTimer = 0.15;
        this.dashCooldown = 1.0;
        this.telemetry.dashCount++;
        engine.spawnParticles(this.pos, this.color, 10);
      }
    }

    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    this.survivalTime += dt;

    // Auto-upgrade weapon based on survival time (every 30s)
    const targetLevel = Math.floor(this.survivalTime / 30) + 1;
    if (targetLevel > this.weaponLevel) {
        this.weaponLevel = targetLevel;
    }

    // Boundary check
    this.pos.x = Math.max(this.radius, Math.min(engine.width - this.radius, this.pos.x));
    this.pos.y = Math.max(this.radius, Math.min(engine.height - this.radius, this.pos.y));

    // Telemetry sampling (every ~0.5s)
    if (Math.random() < 0.02) {
      this.telemetry.movementHeatmap.push({ ...this.pos });
      if (this.telemetry.movementHeatmap.length > 200) this.telemetry.movementHeatmap.shift();
    }

    // Weapons
    if (this.fireTimer > 0) this.fireTimer -= dt;
    const aim = engine.getAim();
    if (aim.fire && this.fireTimer <= 0) {
      const angle = angleBetween(this.pos, aim.pos);
      this.fire(angle, engine);
      this.telemetry.shotPositions.push({ ...this.pos });
      if (this.telemetry.shotPositions.length > 200) this.telemetry.shotPositions.shift();
    }
  }

  fire(angle: number, engine: Engine) {
    const muzzlePos = { ...this.pos };
    muzzlePos.x += Math.cos(angle) * this.radius;
    muzzlePos.y += Math.sin(angle) * this.radius;

    const bulletCount = Math.min(3, this.weaponLevel);

    switch (this.weapon) {
      case WeaponType.SMG:
        for (let i = 0; i < bulletCount; i++) {
           const offset = (i - (bulletCount - 1) / 2) * 0.1;
           engine.addEntity(new Projectile(muzzlePos, angle + offset, this.id, this.color));
        }
        this.fireTimer = Math.max(0.08, 0.15 - (this.weaponLevel * 0.01));
        break;
      case WeaponType.SHOTGUN:
        const pelletCount = 4 + this.weaponLevel;
        for (let i = 0; i < pelletCount; i++) {
          const spread = 0.4 + (this.weaponLevel * 0.05);
          const offset = (Math.random() - 0.5) * spread;
          engine.addEntity(new Projectile(muzzlePos, angle + offset, this.id, this.color, 450 + randomRange(0, 50)));
        }
        this.fireTimer = Math.max(0.3, 0.5 - (this.weaponLevel * 0.02));
        break;
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    const bob = Math.sin(Date.now() * 0.008) * 4;
    
    // Shadow
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 12;
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    
    // Body (Roundy)
    ctx.fillStyle = this.color;
    ctx.beginPath();
    const size = this.radius * 2;
    if (ctx.roundRect) {
      ctx.roundRect(this.pos.x - this.radius, this.pos.y - this.radius + bob, size, size, 10);
    } else {
      ctx.arc(this.pos.x, this.pos.y + bob, this.radius, 0, Math.PI * 2);
    }
    ctx.fill();

    // Eyes
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    const isHappy = this.health > 50;
    ctx.fillStyle = '#000';
    if (isHappy) {
        ctx.beginPath();
        ctx.arc(this.pos.x - 6, this.pos.y - 2 + bob, 2.5, 0, Math.PI * 2);
        ctx.arc(this.pos.x + 6, this.pos.y - 2 + bob, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Blushes
        ctx.fillStyle = '#ffb6c1';
        ctx.beginPath();
        ctx.arc(this.pos.x - 9, this.pos.y + 4 + bob, 2, 0, Math.PI * 2);
        ctx.arc(this.pos.x + 9, this.pos.y + 4 + bob, 2, 0, Math.PI * 2);
        ctx.fill();
    } else {
        // Tired eyes
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(this.pos.x - 8, this.pos.y - 1 + bob);
        ctx.lineTo(this.pos.x - 4, this.pos.y - 1 + bob);
        ctx.moveTo(this.pos.x + 8, this.pos.y - 1 + bob);
        ctx.lineTo(this.pos.x + 4, this.pos.y - 1 + bob);
        ctx.stroke();
    }

    // Health bar - Minimalist
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(this.pos.x - 15, this.pos.y - 35 + bob, 30, 4);
    ctx.fillStyle = this.color;
    ctx.fillRect(this.pos.x - 15, this.pos.y - 35 + bob, (this.health / this.maxHealth) * 30, 4);
  }
}

export class Enemy extends Entity {
  type = EntityType.DRONE;
  speed: number = 80;
  targetId: string | null = null;
  fireTimer: number = randomRange(1, 4);

  constructor(pos: Vector2D, color: string = '#FF5C8D') { // Bubblegum Pink
    super();
    this.pos = { ...pos };
    this.color = color;
    this.radius = 12;
  }

  update(dt: number, engine: Engine) {
    const player = engine.getPlayer();
    if (!player) return;

    const dist = distance(this.pos, player.pos);
    const dir = normalize({ x: player.pos.x - this.pos.x, y: player.pos.y - this.pos.y });

    if (dist > 180) {
      this.pos.x += dir.x * this.speed * dt;
      this.pos.y += dir.y * this.speed * dt;
    } else if (dist < 150) {
      this.pos.x -= dir.x * this.speed * dt;
      this.pos.y -= dir.y * this.speed * dt;
    }

    if (this.fireTimer > 0) this.fireTimer -= dt;
    else {
      const angle = angleBetween(this.pos, player.pos);
      engine.addEntity(new Projectile(this.pos, angle, this.id, this.color, 250));
      this.fireTimer = randomRange(2, 4);
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    const bob = Math.cos(Date.now() * 0.007 + this.pos.x) * 3;
    
    // Shadow
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 10;
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    
    ctx.fillStyle = this.color;
    ctx.beginPath();
    const size = this.radius * 2;
    if (ctx.roundRect) {
      ctx.roundRect(this.pos.x - this.radius, this.pos.y - this.radius + bob, size, size, 8);
    } else {
      ctx.arc(this.pos.x, this.pos.y + bob, this.radius, 0, Math.PI * 2);
    }
    ctx.fill();

    // Small eyes
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(this.pos.x - 4, this.pos.y - 2 + bob, 1.5, 0, Math.PI * 2);
    ctx.arc(this.pos.x + 4, this.pos.y - 2 + bob, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export class EchoClone extends Enemy {
  type = EntityType.ECHO_CLONE;
  profile: CloneProfile;

  constructor(pos: Vector2D, profile: CloneProfile) {
    super(pos, '#B588FF'); // Lavender
    this.profile = profile;
    this.speed = 150 + profile.traits.aggression * 150;
    this.radius = 16;
  }

  update(dt: number, engine: Engine) {
    const player = engine.getPlayer();
    if (!player) return;

    const dist = distance(this.pos, player.pos);
    const dir = normalize({ x: player.pos.x - this.pos.x, y: player.pos.y - this.pos.y });
    
    // Movement based on profile
    let rangeLimit = 300;
    if (this.profile.traits.preferredRange === 'close') rangeLimit = 100;
    if (this.profile.traits.preferredRange === 'far') rangeLimit = 500;

    if (dist > rangeLimit) {
      this.pos.x += dir.x * this.speed * dt;
      this.pos.y += dir.y * this.speed * dt;
    } else if (dist < rangeLimit - 50) {
       this.pos.x -= dir.x * this.speed * dt;
       this.pos.y -= dir.y * this.speed * dt;
    }

    // Erratic movement
    if (this.profile.traits.movementPattern === 'erratic') {
      this.pos.x += (Math.random() - 0.5) * 50 * dt;
      this.pos.y += (Math.random() - 0.5) * 50 * dt;
    }

    if (this.fireTimer > 0) this.fireTimer -= dt;
    else {
      const accuracy = this.profile.traits.accuracy;
      let angle = angleBetween(this.pos, player.pos);
      // Accuracy modifier
      angle += (Math.random() - 0.5) * (1 - accuracy) * 0.5;

      engine.addEntity(new Projectile(this.pos, angle, this.id, this.color, 400));
      this.fireTimer = randomRange(0.2, 1.0) / (this.profile.traits.aggression + 0.5);
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    const bob = Math.sin(Date.now() * 0.008 + this.id.length) * 5;
    
    // Shadow
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 15;
    ctx.shadowColor = 'rgba(0,0,0,0.5)';

    // Aura 
    ctx.shadowBlur = 20;
    ctx.shadowColor = this.color;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(this.pos.x - this.radius, this.pos.y - this.radius + bob, this.radius * 2, this.radius * 2, 20);
    } else {
      ctx.arc(this.pos.x, this.pos.y + bob, this.radius, 0, Math.PI * 2);
    }
    ctx.fill();

    // Glassy highlight
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.arc(this.pos.x - 5, this.pos.y - 5 + bob, 4, 0, Math.PI * 2);
    ctx.fill();
    
    // Label
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Space Grotesk';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 5;
    ctx.shadowColor = '#000';
    ctx.fillText(this.profile.personality.toUpperCase(), this.pos.x, this.pos.y - 25 + bob);
    ctx.shadowBlur = 0;
  }
}

export class Engine {
  entities: Entity[] = [];
  width: number;
  height: number;
  ctx: CanvasRenderingContext2D;
  player: Player | null = null;
  input = { x: 0, y: 0, dash: false };
  aim = { pos: { x: 0, y: 0 }, fire: false };
  onGameOver: (telemetry: TelemetryData) => void;
  score = 0;
  wave = 1;

  constructor(ctx: CanvasRenderingContext2D, onGameOver: (tel: TelemetryData) => void) {
    this.ctx = ctx;
    this.width = ctx.canvas.width;
    this.height = ctx.canvas.height;
    this.onGameOver = onGameOver;
  }

  clones: CloneProfile[] = [];

  init(clones: CloneProfile[] = []) {
    this.entities = [];
    this.player = new Player(this.width, this.height);
    this.entities.push(this.player);
    this.score = 0;
    this.wave = 1;
    this.clones = clones;
    this.spawnWave();
  }

  spawnWave() {
    // Basic enemies
    for (let i = 0; i < 3 + this.wave; i++) {
        const pos = this.getRandomEdgePos();
        this.addEntity(new Enemy(pos));
    }

    // Clones
    this.clones.forEach(profile => {
        const pos = this.getRandomEdgePos();
        this.addEntity(new EchoClone(pos, profile));
    });
  }

  getRandomEdgePos(): Vector2D {
    const side = Math.floor(Math.random() * 4);
    if (side === 0) return { x: Math.random() * this.width, y: -20 };
    if (side === 1) return { x: Math.random() * this.width, y: this.height + 20 };
    if (side === 2) return { x: -20, y: Math.random() * this.height };
    return { x: this.width + 20, y: Math.random() * this.height };
  }

  addEntity(e: Entity) {
    this.entities.push(e);
  }

  spawnParticles(pos: Vector2D, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      this.addEntity(new Particle(pos, color));
    }
  }

  getPlayer() { return this.player; }
  getInput() { return this.input; }
  getAim() { return this.aim; }

  shake = 0;

  update(dt: number) {
    if (this.shake > 0) {
      this.shake -= dt * 10;
      if (this.shake < 0) this.shake = 0;
    }
    
    this.entities.forEach(e => e.update(dt, this));

    // Collision detection
    const projectiles = this.entities.filter(e => e.type === EntityType.PROJECTILE && !e.dead) as Projectile[];
    const collidables = this.entities.filter(e => [EntityType.PLAYER, EntityType.DRONE, EntityType.ECHO_CLONE].includes(e.type) && !e.dead);
    const pickups = this.entities.filter(e => e.type === EntityType.PICKUP && !e.dead) as Pickup[];

    // Pickup collection
    if (this.player) {
      pickups.forEach(p => {
        if (checkCollision(this.player!.pos, this.player!.radius, p.pos, p.radius)) {
          p.dead = true;
          if (p.pickupType === PickupType.HEALTH) {
            this.player!.health = Math.min(this.player!.maxHealth, this.player!.health + 25);
            this.spawnParticles(p.pos, p.color, 10);
          } else if (p.pickupType === PickupType.WEAPON_UPGRADE) {
            this.player!.weaponLevel++;
            this.spawnParticles(p.pos, p.color, 15);
          }
        }
      });
    }

    projectiles.forEach(p => {
      collidables.forEach(c => {
        if (p.ownerId !== c.id && checkCollision(p.pos, p.radius, c.pos, c.radius)) {
          p.dead = true;
          c.health -= p.damage;
          this.shake = Math.max(this.shake, 2);
          if (c.health <= 0) {
            c.dead = true;
            this.shake = Math.max(this.shake, 5);
            this.spawnParticles(c.pos, c.color, 15);
            if (c.type !== EntityType.PLAYER) {
                this.score += 100;
                if (this.player) {
                   this.player.telemetry.enemiesKilled++;
                   // Chance to spawn pickup on kill
                   if (Math.random() < 0.15) {
                      const type = Math.random() < 0.7 ? PickupType.HEALTH : PickupType.WEAPON_UPGRADE;
                      this.addEntity(new Pickup({ ...c.pos }, type));
                   }
                }
            }
          }
          if (c.type === EntityType.PLAYER) {
             if (this.player) this.player.telemetry.hitsTaken++;
          }
        }
      });
    });

    this.entities = this.entities.filter(e => !e.dead);

    if (this.player?.dead) {
      this.onGameOver(this.player.telemetry);
      this.player = null;
    }

    // Waves escalation
    const enemies = this.entities.filter(e => [EntityType.DRONE, EntityType.ECHO_CLONE].includes(e.type));
    if (enemies.length === 0 && !this.player?.dead && this.player) {
        this.wave++;
        this.spawnWave(); 
    }
  }

  draw() {
    this.ctx.save();
    if (this.shake > 0) {
      this.ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    
    // Background - Midnight soft blue
    this.ctx.fillStyle = '#0a0a14';
    this.ctx.fillRect(0, 0, this.width, this.height);

    // Grid effect - Softer
    this.ctx.strokeStyle = '#202030';
    this.ctx.lineWidth = 1;
    for (let x = 0; x < this.width; x += 50) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, this.height);
      this.ctx.stroke();
    }
    for (let y = 0; y < this.height; y += 50) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(this.width, y);
      this.ctx.stroke();
    }

    this.entities.forEach(e => e.draw(this.ctx));

    // Pointer feedback
    const aim = this.getAim();
    this.ctx.strokeStyle = '#FF00FF';
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    const cursorBob = Math.sin(Date.now() * 0.01) * 3;
    this.ctx.arc(aim.pos.x, aim.pos.y, 8 + cursorBob, 0, Math.PI * 2);
    this.ctx.stroke();
    
    // Crosshair dot
    this.ctx.fillStyle = '#FF00FF';
    this.ctx.beginPath();
    this.ctx.arc(aim.pos.x, aim.pos.y, 2, 0, Math.PI * 2);
    this.ctx.fill();
    
    this.ctx.restore();
  }
}
