window.TLS = window.TLS || {};

window.TLS.storage = (() => {
    const databaseName = "the-last-stand";
    const databaseVersion = 1;
    const storeNames = ["player", "islands", "world", "factions"];
    const legacyKeys = {
        "tls-progreso": ["player", "progress"],
        "tls-islas": ["islands", "owners"],
        "tls-islas-descubiertas": ["islands", "discovered"],
        "tls-islas-posiciones-v2": ["world", "islandPositions"],
        "tls-barcos-facciones": ["factions", "ships"],
        "tls-facciones-hostiles": ["factions", "hostileIds"],
    };
    let databasePromise;

    function openDatabase() {
        if (databasePromise) return databasePromise;

        databasePromise = new Promise((resolve, reject) => {
            if (!window.indexedDB) {
                reject(new Error("IndexedDB no está disponible en este navegador."));
                return;
            }

            const request = window.indexedDB.open(databaseName, databaseVersion);
            request.onupgradeneeded = () => {
                const database = request.result;
                storeNames.forEach((storeName) => {
                    if (!database.objectStoreNames.contains(storeName)) {
                        database.createObjectStore(storeName, { keyPath: "key" });
                    }
                });
            };
            request.onsuccess = () => {
                const database = request.result;
                database.onversionchange = () => database.close();
                resolve(database);
            };
            request.onerror = () => reject(request.error || new Error("No se pudo abrir la base de datos."));
            request.onblocked = () => reject(new Error("La actualización de la base de datos está bloqueada."));
        }).catch((error) => {
            databasePromise = null;
            throw error;
        });

        return databasePromise;
    }

    async function get(storeName, key) {
        const database = await openDatabase();
        return new Promise((resolve, reject) => {
            const transaction = database.transaction(storeName, "readonly");
            const request = transaction.objectStore(storeName).get(key);
            request.onsuccess = () => resolve(request.result ? request.result.value : undefined);
            request.onerror = () => reject(request.error || new Error(`No se pudo leer ${key}.`));
            transaction.onabort = () => reject(transaction.error || new Error(`Falló la lectura de ${key}.`));
        });
    }

    async function put(storeName, key, value) {
        const database = await openDatabase();
        return new Promise((resolve, reject) => {
            const transaction = database.transaction(storeName, "readwrite");
            transaction.objectStore(storeName).put({ key, value });
            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error || new Error(`No se pudo guardar ${key}.`));
            transaction.onabort = () => reject(transaction.error || new Error(`Falló el guardado de ${key}.`));
        });
    }

    async function migrateLegacyData() {
        const migratedKeys = [];
        for (const [legacyKey, [storeName, databaseKey]] of Object.entries(legacyKeys)) {
            const legacyValue = localStorage.getItem(legacyKey);
            if (legacyValue === null) continue;

            const existingValue = await get(storeName, databaseKey);
            if (existingValue === undefined) {
                await put(storeName, databaseKey, JSON.parse(legacyValue));
            }
            migratedKeys.push(legacyKey);
        }

        migratedKeys.forEach((key) => localStorage.removeItem(key));
    }

    async function initialize() {
        await openDatabase();
        await migrateLegacyData();
    }

    async function save(storeName, key, value) {
        try {
            await put(storeName, key, value);
            return true;
        } catch (error) {
            console.error(error);
            if (TLS.ui) TLS.ui.setStatus("No se pudieron guardar los datos del juego.");
            return false;
        }
    }

    function recoverAtFirstIsland() {
        const respawnIsland = islands.concat(fillerIslands).find((island) =>
            island.id === firstCapturedIslandId && island.dueno === "Jugador"
        );

        life = 100;
        if (respawnIsland) {
            ship.x = respawnIsland.worldX + respawnIsland.width * .65 - ship.width / 2;
            ship.y = respawnIsland.worldY - ship.height / 2;
        } else if (firstCapturedIsland && firstCapturedIsland.id === firstCapturedIslandId) {
            ship.x = firstCapturedIsland.worldX + firstCapturedIsland.width * .65 - ship.width / 2;
            ship.y = firstCapturedIsland.worldY - ship.height / 2;
        } else {
            ship.x = 0;
            ship.y = 0;
        }

        TLS.world.saveProgress();
        TLS.ui.updateHud();
        const islandName = respawnIsland?.nombre || firstCapturedIsland?.nombre;
        TLS.ui.setStatus(islandName
            ? `Tu barco fue reparado y reapareció en ${islandName}.`
            : "Tu barco fue reparado y reapareció en el punto inicial."
        );
    }

    return { get, initialize, recoverAtFirstIsland, save };
})();