TLS.world = (() => {
    function normalizeGarrison(garrison) {
        return {
            hombres: Number.isSafeInteger(garrison?.hombres) ? Math.max(0, garrison.hombres) : 0,
            canones: Number.isSafeInteger(garrison?.canones) ? Math.max(0, garrison.canones) : 0,
        };
    }

    async function generateRandomIslandPositions(count) {
        const positions = [];

        while (positions.length < count) {
            const position = [
                (Math.random() * 2 - 1) * ISLAND_WORLD_RANGE,
                (Math.random() * 2 - 1) * ISLAND_WORLD_RANGE,
            ];
            const tooClose = positions.some(([x, y]) =>
                Math.hypot(position[0] - x, position[1] - y) < MIN_ISLAND_DISTANCE
            );

            if (!tooClose) positions.push(position);
        }

        const saved = await TLS.storage.save("world", "islandPositions", positions);
        if (!saved) throw new Error("No se pudieron guardar las posiciones de las islas.");
        return positions;
    }

    async function getIslandPositions(count) {
        const savedPositions = await TLS.storage.get("world", "islandPositions");

        if (
            Array.isArray(savedPositions) &&
            savedPositions.length === count &&
            savedPositions.every((position) =>
                Array.isArray(position) &&
                position.length === 2 &&
                position.every((value) => Number.isFinite(value) && Math.abs(value) <= ISLAND_WORLD_RANGE)
            ) &&
            savedPositions.every((position, index) =>
                savedPositions.slice(index + 1).every((otherPosition) =>
                    Math.hypot(position[0] - otherPosition[0], position[1] - otherPosition[1]) >= MIN_ISLAND_DISTANCE
                )
            )
        ) {
            return savedPositions;
        }

        return generateRandomIslandPositions(count);
    }

    function discoverIsland(isla) {
        if (isla.descubierta) return;

        isla.descubierta = true;
        discoveredIslandIds[isla.id] = true;
        TLS.storage.save("islands", "discovered", discoveredIslandIds);
        TLS.ui.setStatus(`Descubriste ${isla.nombre}. Coordenadas: X ${Math.round(isla.worldX)}, Y ${Math.round(isla.worldY)}.`);
    }

    function initializeMerchantShips() {
        merchantShips = islands.map((isla, index) => {
            const angle = (Math.PI * 2 * index) / islands.length;
            const radius = 2600 + (index % 2) * 500;
            return {
                id: `merchant-${isla.id}`,
                islandId: isla.id,
                nombre: "Barco mercante",
                worldX: Math.cos(angle) * radius,
                worldY: Math.sin(angle) * radius,
                width: 76,
                height: 76,
                image: merchantShipImage,
            };
        });
    }

    async function loadIslands() {
        try {
            const [islandsResponse, factionsResponse, factionShipsResponse] = await Promise.all([
                fetch("./Utils/islas.json"),
                fetch("./Utils/Facciones.json"),
                fetch("./Utils/IslasRelleno.json"),
            ]);
            if (!islandsResponse.ok) throw new Error("No se pudo cargar islas.json");
            if (!factionsResponse.ok) throw new Error("No se pudo cargar Facciones.json");
            if (!factionShipsResponse.ok) throw new Error("No se pudo cargar el JSON de barcos de facciones");
            islandOwners = await TLS.storage.get("islands", "owners") || {};
            discoveredIslandIds = await TLS.storage.get("islands", "discovered") || {};
            ownedMapIds = await TLS.storage.get("islands", "maps") || {};
            const savedProgress = await TLS.storage.get("player", "progress");
            const savedFactionShips = await TLS.storage.get("factions", "ships") || {};
            const savedHostileFactionIds = await TLS.storage.get("factions", "hostileIds") || [];
            islandGarrisons = await TLS.storage.get("islands", "garrisons") || {};
            const [loadedIslands, loadedFactions, loadedFactionShips] = await Promise.all([
                islandsResponse.json(),
                factionsResponse.json(),
                factionShipsResponse.json(),
            ]);
            TLS.factions.initialize(loadedFactions, loadedFactionShips, savedFactionShips, savedHostileFactionIds);
            ownedFillerIslandCount = Object.keys(islandOwners).filter((id) =>
                id.startsWith("filler-") && islandOwners[id] === "Jugador"
            ).length;
            const islandPositions = await getIslandPositions(loadedIslands.length);

            islands = loadedIslands.map((isla, index) => ({
                ...isla,
                dueno: islandOwners[isla.id] ?? isla.dueno,
                descubierta: discoveredIslandIds[isla.id] === true || ownedMapIds[isla.id] === true,
                width: isla.tamano === "enorme" ? 150 : isla.tamano === "grande" ? 135 : 118,
                height: isla.tamano === "enorme" ? 150 : isla.tamano === "grande" ? 135 : 118,
                worldX: islandPositions[index][0],
                worldY: islandPositions[index][1],
                x: 0,
                y: 0,
                generated: false,
                imageIndex: index,
                image: new Image(),
            }));
            islands.forEach((isla, index) => {
                isla.image.src = `src/sprites/${islandImageNames[index]}`;
            });
            initializeMerchantShips();

            if (savedProgress) {
                const savedShips = Array.isArray(savedProgress.barcos) ? savedProgress.barcos : [];
                playerShips = savedShips
                    .filter((savedShip) => savedShip && Number.isSafeInteger(savedShip.id) && savedShip.id > 0)
                    .map((savedShip) => ({
                        id: savedShip.id,
                        hullLevel: Number.isSafeInteger(savedShip.hullLevel) ? Math.max(0, Math.min(5, savedShip.hullLevel)) : 0,
                        cannonLevel: Number.isSafeInteger(savedShip.cannonLevel) ? Math.max(0, Math.min(5, savedShip.cannonLevel)) : 0,
                        speedLevel: Number.isSafeInteger(savedShip.speedLevel) ? Math.max(0, Math.min(5, savedShip.speedLevel)) : 0,
                        guardIslandId: savedShip.guardIslandId ?? null,
                        currentHealth: Number.isFinite(savedShip.currentHealth)
                            ? Math.max(0, Math.min(100 + Math.max(0, Math.min(5, savedShip.hullLevel || 0)) * 20, savedShip.currentHealth))
                            : 100,
                        worldX: Number.isFinite(savedShip.worldX) ? savedShip.worldX : ship.x + ship.width / 2,
                        worldY: Number.isFinite(savedShip.worldY) ? savedShip.worldY : ship.y + ship.height / 2,
                    }));
                if (playerShips.length === 0) playerShips = [{ id: 1, hullLevel: 0, cannonLevel: 0, speedLevel: 0 }];
                hombres = Number.isFinite(savedProgress.tripulacion)
                    ? Math.max(0, Math.min(savedProgress.tripulacion, playerShips.length * MAX_CREW_PER_SHIP))
                    : hombres;
                oro = Number.isFinite(savedProgress.oro) ? Math.max(0, savedProgress.oro) : oro;
                madera = Number.isFinite(savedProgress.madera) ? Math.max(0, savedProgress.madera) : madera;
                hierro = Number.isFinite(savedProgress.hierro) ? Math.max(0, savedProgress.hierro) : hierro;
                life = Number.isFinite(savedProgress.vida) ? Math.max(0, Math.min(100, savedProgress.vida)) : life;
                balas = Number.isFinite(savedProgress.municion) ? Math.max(0, savedProgress.municion) : balas;
                ship.speed = 5 + playerShips[0].speedLevel * .5;
            }

            islands.forEach((isla) => {
                islandGarrisons[isla.id] = normalizeGarrison(islandGarrisons[isla.id]);
                isla.guarnicion = islandGarrisons[isla.id];
            });
            fillerIslands.forEach((isla) => {
                isla.guarnicion = normalizeGarrison(islandGarrisons[isla.id]);
            });

            firstCapturedIsland = await TLS.storage.get("islands", "firstCapturedIsland") || null;
            firstCapturedIslandId = firstCapturedIsland?.id ||
                await TLS.storage.get("islands", "firstCapturedIslandId") || null;
            if (!firstCapturedIslandId) {
                firstCapturedIslandId = islands.find((isla) => isla.dueno === "Jugador")?.id || null;
                if (firstCapturedIslandId) {
                    firstCapturedIsland = islands.find((isla) => isla.id === firstCapturedIslandId);
                    TLS.storage.save("islands", "firstCapturedIsland", {
                        id: firstCapturedIsland.id,
                        nombre: firstCapturedIsland.nombre,
                        worldX: firstCapturedIsland.worldX,
                        worldY: firstCapturedIsland.worldY,
                        width: firstCapturedIsland.width,
                    });
                }
            }

            generateNearbyChunks();
            playerShips.forEach((playerShip) => {
                if (typeof playerShip.guardIslandId !== "string") return;
                const coordinates = playerShip.guardIslandId.match(/^filler-(-?\d+)-(-?\d+)$/);
                if (coordinates) generateChunk(Number(coordinates[1]), Number(coordinates[2]));
            });
            TLS.ui.updateHud();
            TLS.ui.updateOwnedIslands();
            TLS.ui.updateMaps();
            TLS.ui.setStatus("Islas cargadas. Acerca tu barco a un mercante para recibir un mapa.");
            if (life <= 0) TLS.storage.recoverAtFirstIsland();
        } catch (error) {
            console.error(error);
            TLS.ui.setStatus("No se pudieron cargar las islas.");
        }
    }

    function hashWorldPosition(chunkX, chunkY, sample) {
        let value = Math.imul(chunkX + 31, 374761393) + Math.imul(chunkY + 53, 668265263);
        value = (value ^ Math.imul(sample + 97, 1274126177)) >>> 0;
        value = Math.imul(value ^ (value >>> 13), 1274126177);
        return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
    }

    function generateChunk(chunkX, chunkY) {
        const chunkKey = `${chunkX}:${chunkY}`;
        if (generatedChunks.has(chunkKey) || islands.length === 0) return;
        generatedChunks.add(chunkKey);
        if (chunkX % FILLER_SPACING_CHUNKS !== 0 || chunkY % FILLER_SPACING_CHUNKS !== 0) return;

        for (let sample = 0; sample < 3; sample++) {
            const worldX = chunkX * CHUNK_SIZE + 180 + hashWorldPosition(chunkX, chunkY, sample + 40) * (CHUNK_SIZE - 360);
            const worldY = chunkY * CHUNK_SIZE + 180 + hashWorldPosition(chunkX, chunkY, sample + 50) * (CHUNK_SIZE - 360);
            const tooCloseToExistingIsland = islands.some((isla) =>
                Math.hypot(isla.worldX - worldX, isla.worldY - worldY) < MIN_ISLAND_DISTANCE
            ) || fillerIslands.some((isla) =>
                Math.hypot(isla.worldX - worldX, isla.worldY - worldY) < MIN_ISLAND_DISTANCE
            );
            if (tooCloseToExistingIsland) continue;

            const id = `filler-${chunkX}-${chunkY}`;
            fillerIslands.push({
                id,
                nombre: "Isla de relleno",
                dueno: islandOwners[id] ?? null,
                descubierta: discoveredIslandIds[id] === true,
                tamano: "pequena",
                nivel: 1,
                tripulacion: 8,
                loot: { oro: 0 },
                guarnicion: normalizeGarrison(islandGarrisons[id]),
                width: 120,
                height: 120,
                worldX,
                worldY,
                x: 0,
                y: 0,
                generated: true,
                relleno: true,
                image: fillerIslandImage,
            });
            break;
        }
    }

    function generateNearbyChunks() {
        const shipChunkX = Math.floor(ship.x / CHUNK_SIZE);
        const shipChunkY = Math.floor(ship.y / CHUNK_SIZE);

        for (let chunkY = shipChunkY - 1; chunkY <= shipChunkY + 1; chunkY++) {
            for (let chunkX = shipChunkX - 1; chunkX <= shipChunkX + 1; chunkX++) {
                generateChunk(chunkX, chunkY);
            }
        }

    }

    async function saveProgress() {
        islands.forEach((isla) => {
            islandOwners[isla.id] = isla.dueno;
        });
        fillerIslands.forEach((isla) => {
            islandOwners[isla.id] = isla.dueno;
            islandGarrisons[isla.id] = isla.guarnicion;
        });
        islands.forEach((isla) => {
            islandGarrisons[isla.id] = isla.guarnicion;
        });
        const saveResults = await Promise.all([
            TLS.storage.save("islands", "owners", islandOwners),
            TLS.storage.save("islands", "garrisons", islandGarrisons),
            TLS.storage.save("player", "progress", {
                tripulacion: hombres,
                oro,
                madera,
                hierro,
                vida: life,
                municion: balas,
                barcos: playerShips,
            }),
        ]);
        return saveResults.every(Boolean);
    }

    return { discoverIsland, loadIslands, generateNearbyChunks, saveProgress };
})();
