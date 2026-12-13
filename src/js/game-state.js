window.TLS = window.TLS || {};
const TLS = window.TLS;

// Shared bindings keep the ordered classic scripts compatible with file://.
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

let life = 100;
let balas = 100;
let hombres = 25;
let oro = 0;
let madera = 0;
let hierro = 0;
let playerShips = [{ id: 1, hullLevel: 0, cannonLevel: 0, speedLevel: 0 }];
let islandGarrisons = {};
const lastIslandCannonAttackAt = {};
const MAX_CREW_PER_SHIP = 100;
let islands = [];
let fillerIslands = [];
let merchantShips = [];
let islandOwners = {};
let ownedMapIds = {};
let firstCapturedIslandId = null;
let firstCapturedIsland = null;
let factions = [];
let factionShips = [];
let enemyPatrols = [];
let enemyProjectiles = [];
let hostileFactionIds = new Set();
let discoveredIslandIds = {};
let ownedFillerIslandCount = 0;
let fillerProductionProgressMs = 0;
let nearestIsland = null;
let nearestMerchant = null;
let lastStatus = "";
let lastCoordinateUpdateAt = 0;
let lastFactionStateSaveAt = 0;
let lastPatrolSpawnAt = 0;
let patrolSpawnCount = 0;
const world = { cameraX: 0, cameraY: 0 };
const playerHeading = { x: 0, y: -1 };
TLS.config = Object.freeze({
    CHUNK_SIZE: 1000,
    ISLAND_WORLD_RANGE: 20_000,
    MIN_ISLAND_DISTANCE: 5_000,
    FILLER_SPACING_CHUNKS: 6,
    ISLAND_DISCOVERY_RADIUS: 800,
    MINIMAP_RANGE: 6000,
    FILLER_GOLD_PER_MINUTE: 10,
    FILLER_WOOD_PER_MINUTE: 5,
    RESOURCE_TICK_MS: 60_000,
    PLAYER_CANNON_DAMAGE: 650,
    SHIP_BUILD_WOOD_COST: 150,
    SHIP_BUILD_GOLD_COST: 300,
    COMPANION_ATTACK_RANGE: 900,
    COMPANION_ATTACK_COOLDOWN: 1800,
    CANNON_WOOD_COST: 40,
    CANNON_GOLD_COST: 80,
    ISLAND_CANNON_RANGE: 900,
    ISLAND_CANNON_DAMAGE: 160,
    FACTION_DEFENSE_RADIUS: 900,
    FACTION_ATTACK_RANGE: 750,
    FACTION_RIVAL_RANGE: 1200,
    FACTION_CAPTURE_RANGE: 140,
    PATROL_INTERVAL_MS: 300_000,
    PATROL_COUNT: 2,
    PATROL_ORBIT_RADIUS: 650,
    PATROL_ATTACK_RANGE: 750,
});
const {
    CHUNK_SIZE,
    ISLAND_WORLD_RANGE,
    MIN_ISLAND_DISTANCE,
    FILLER_SPACING_CHUNKS,
    ISLAND_DISCOVERY_RADIUS,
    MINIMAP_RANGE,
    FILLER_GOLD_PER_MINUTE,
    FILLER_WOOD_PER_MINUTE,
    RESOURCE_TICK_MS,
    PLAYER_CANNON_DAMAGE,
    FACTION_DEFENSE_RADIUS,
    FACTION_ATTACK_RANGE,
    FACTION_RIVAL_RANGE,
    FACTION_CAPTURE_RANGE,
    PATROL_INTERVAL_MS,
    PATROL_COUNT,
    PATROL_ORBIT_RADIUS,
    PATROL_ATTACK_RANGE,
} = TLS.config;
const generatedChunks = new Set();
let lastFillerProductionAt = Date.now();
const fillerIslandImage = new Image();
fillerIslandImage.src = "src/sprites/isla-relleno.png";

const shipImage = new Image();
shipImage.src = "barco.png";
const companionShipImage = new Image();
companionShipImage.src = "src/sprites/companero.png";
const merchantShipImage = new Image();
merchantShipImage.src = "src/sprites/mercante.png";
const oceanImage = new Image();
oceanImage.src = "MarDeFondo.jpeg";

const islandImageNames = [
    "isla-calavera.png",
    "isla-naufragio.png",
    "isla-esmeralda.png",
    "isla-corsario.png",
    "isla-kraken.png",
    "isla-condenados.png",
    "isla-holandes.png",
    "isla-perla-negra.png",
];
const factionShipImageNames = {
    1: "saqueador-negro.png",
    2: "acorazado-oscuro.png",
    3: "galeon-verde.png",
    4: "calavera-marron.png",
    5: "corsario-rojo.png",
    6: "buque-dorado.png",
    7: "barco-fantasma.png",
    8: "acorazado-oscuro.png",
    9: "dragon-turquesa.png",
    10: "corsario-rojo.png",
    11: "galeon-verde.png",
    12: "dragon-turquesa.png",
};

const ship = {
    x: 0,
    y: 0,
    width: 110,
    height: 110,
    speed: 5,
};

const shootDirection = { x: 0, y: -1 };
const bullets = [];
const shootCooldown = 1100; // milisegundos entre disparos
let nextShootTime = 0;
const moveKeys = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false,
};
const velocity = { x: 0, y: 0 };
const stick = { x: 0, y: 0 }; // joystick táctil, de -1 a 1
