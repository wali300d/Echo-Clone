export type Vector2D = { x: number; y: number };

export enum EntityType {
  PLAYER = "PLAYER",
  DRONE = "DRONE",
  ECHO_CLONE = "ECHO_CLONE",
  PROJECTILE = "PROJECTILE",
  PARTICLE = "PARTICLE",
  PICKUP = "PICKUP",
}

export enum PickupType {
  HEALTH = "HEALTH",
  WEAPON_UPGRADE = "WEAPON_UPGRADE",
}

export enum WeaponType {
  SMG = "SMG",
  SHOTGUN = "SHOTGUN",
  SNIPER = "SNIPER",
}

export interface Traits {
  aggression: number;
  dodgeFrequency: number;
  preferredRange: 'close' | 'medium' | 'far';
  accuracy: number;
  movementPattern: 'erratic' | 'smooth' | 'flanking' | 'stiff';
}

export interface CloneProfile {
  personality: string;
  reasoning: string;
  traits: Traits;
}

export interface TelemetryData {
  movementHeatmap: Vector2D[];
  shotPositions: Vector2D[];
  hitsTaken: number;
  enemiesKilled: number;
  preferredWeapon: WeaponType;
  dashCount: number;
  averageSpeed: number;
}

export interface GameState {
  score: number;
  wave: number;
  weaponLevel: number;
  clones: CloneProfile[];
  status: 'start' | 'playing' | 'gameover' | 'analyzing';
  lastRunAnalysis?: CloneProfile;
}
