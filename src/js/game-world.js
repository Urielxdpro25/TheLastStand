TLS.world = (() => {
    function generateRandomIslandPositions(count) {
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

        localStorage.setItem("tls-islas-posiciones-v2", JSON.stringify(positions));
        return positions;
    }

    function getIslandPositions(count) {
        const savedPositions = JSON.parse(localStorage.getItem("tls-islas-posiciones-v2") || "null");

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
        localStorage.setItem("tls-islas-descubiertas", JSON.stringify(discoveredIslandIds));
        TLS.ui.setStatus(`Descubriste ${isla.nombre}. Coordenadas: X ${Math.round(isla.worldX)}, Y ${Math.round(isla.worldY)}.`);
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
            const savedData = JSON.parse(localStorage.getItem("tls-islas") || "null");
            discoveredIslandIds = JSON.parse(localStorage.getItem("tls-islas-descubiertas") || "{}");
            const savedProgress = JSON.parse(localStorage.getItem("tls-progreso") || "null");
            const savedFactionShips = JSON.parse(localStorage.getItem("tls-barcos-facciones") || "{}");
            const savedHostileFactionIds = JSON.parse(localStorage.getItem("tls-facciones-hostiles") || "[]");
            const [loadedIslands, loadedFactions, loadedFactionShips] = await Promise.all([
                islandsResponse.json(),
                factionsResponse.json(),
                factionShipsResponse.json(),
            ]);
            TLS.factions.initialize(loadedFactions, loadedFactionShips, savedFactionShips, savedHostileFactionIds);
            ownedFillerIslandCount = Object.keys(savedData || {}).filter((id) =>
                id.startsWith("filler-") && savedData[id] === "Jugador"
            ).length;
            const islandPositions = getIslandPositions(loadedIslands.length);

            islands = loadedIslands.map((isla, index) => ({
                ...isla,
                dueno: savedData?.[isla.id] ?? isla.dueno,
                descubierta: discoveredIslandIds[isla.id] === true,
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
                isla.image.src = `src/Islas/${islandImageNames[index]}`;
            });

            if (savedProgress) {
                hombres = savedProgress.tripulacion ?? hombres;
                oro = savedProgress.oro ?? oro;
                madera = savedProgress.madera ?? madera;
                life = savedProgress.vida ?? life;
                balas = savedProgress.municion ?? balas;
            }

            generateNearbyChunks();
            TLS.ui.updateHud();
            TLS.ui.setStatus("Islas cargadas. Acerca tu barco y presiona E.");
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

        const savedData = JSON.parse(localStorage.getItem("tls-islas") || "null");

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
                dueno: savedData?.[id] ?? null,
                descubierta: discoveredIslandIds[id] === true,
                tamano: "pequena",
                nivel: 1,
                tripulacion: 8,
                loot: { oro: 0 },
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

    function saveProgress() {
        const islandOwners = JSON.parse(localStorage.getItem("tls-islas") || "{}");
        islands.forEach((isla) => {
            islandOwners[isla.id] = isla.dueno;
        });
        fillerIslands.forEach((isla) => {
            islandOwners[isla.id] = isla.dueno;
        });
        localStorage.setItem("tls-islas", JSON.stringify(islandOwners));
        localStorage.setItem("tls-progreso", JSON.stringify({
            tripulacion: hombres,
            oro,
            madera,
            vida: life,
            municion: balas,
        }));
    }

    return { discoverIsland, loadIslands, generateNearbyChunks, saveProgress };
})();
