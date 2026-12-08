window.TLS = window.TLS || {};

TLS.shipyard = (() => {
    let progress = {
        tripulacion: 25,
        oro: 0,
        madera: 0,
        vida: 100,
        municion: 100,
        barcos: [{ id: 1, hullLevel: 0, cannonLevel: 0, speedLevel: 0 }],
    };
    let busy = false;

    function setStatus(message) {
        document.getElementById("shipyard-status").textContent = message;
    }

    function getCost(level) {
        return { wood: 100 + level * 50, gold: 250 + level * 100 };
    }

    function render() {
        const flagship = progress.barcos[0];
        document.getElementById("shipyard-gold").textContent = progress.oro;
        document.getElementById("shipyard-wood").textContent = progress.madera;
        document.getElementById("shipyard-crew").textContent =
            `${progress.tripulacion}/${progress.barcos.length * 100}`;
        document.getElementById("shipyard-ships").textContent = progress.barcos.length;
        document.getElementById("shipyard-life").textContent = `${progress.vida}%`;

        const missingHealth = 100 - progress.vida;
        document.getElementById("repair-cost").textContent = missingHealth > 0
            ? `Costo: ${missingHealth} madera y ${missingHealth * 2} oro`
            : "El barco está completamente reparado.";
        document.getElementById("build-ship-cost").textContent =
            `Costo: ${150 + Math.max(0, progress.barcos.length - 1) * 75} madera y ${300 + Math.max(0, progress.barcos.length - 1) * 150} oro`;

        [
            ["hull-upgrade-cost", flagship.hullLevel],
            ["cannon-upgrade-cost", flagship.cannonLevel],
            ["sails-upgrade-cost", flagship.speedLevel],
        ].forEach(([elementId, level]) => {
            const cost = getCost(level);
            document.getElementById(elementId).textContent = level >= 5
                ? "Nivel máximo alcanzado."
                : `Nivel ${level} · ${cost.wood} madera y ${cost.gold} oro`;
        });
        document.querySelectorAll(".shipyard-actions button").forEach((button) => {
            button.disabled = busy;
        });
    }

    async function commitChange(change, successMessage) {
        if (busy) return;
        const previousProgress = JSON.parse(JSON.stringify(progress));
        const validationMessage = change();
        if (validationMessage) {
            setStatus(validationMessage);
            render();
            return;
        }

        busy = true;
        render();
        setStatus("Guardando los cambios de la flota...");
        const saved = await TLS.storage.save("player", "progress", progress);
        busy = false;
        if (!saved) {
            progress = previousProgress;
            render();
            setStatus("No se pudo guardar el cambio; se restauraron tus recursos.");
            return;
        }
        render();
        setStatus(successMessage);
    }

    function repairShip() {
        commitChange(() => {
            const missingHealth = 100 - progress.vida;
            const woodCost = missingHealth;
            const goldCost = missingHealth * 2;
            if (missingHealth <= 0) return "El barco no necesita reparaciones.";
            if (progress.madera < woodCost || progress.oro < goldCost) {
                return `Necesitas ${woodCost} madera y ${goldCost} oro para reparar el barco.`;
            }
            progress.madera -= woodCost;
            progress.oro -= goldCost;
            progress.vida = 100;
            return null;
        }, "¡Barco reparado al 100%!");
    }

    function buildShip() {
        commitChange(() => {
            const fleetSize = progress.barcos.length;
            const woodCost = 150 + Math.max(0, fleetSize - 1) * 75;
            const goldCost = 300 + Math.max(0, fleetSize - 1) * 150;
            if (progress.madera < woodCost || progress.oro < goldCost) {
                return `Necesitas ${woodCost} madera y ${goldCost} oro para construir otro barco.`;
            }
            progress.madera -= woodCost;
            progress.oro -= goldCost;
            progress.barcos.push({
                id: Math.max(...progress.barcos.map((ship) => ship.id)) + 1,
                hullLevel: 0,
                cannonLevel: 0,
                speedLevel: 0,
            });
            return null;
        }, "¡Nuevo barco construido! Ahora puedes llevar 100 tripulantes más.");
    }

    function upgradeShip(levelKey, successMessage) {
        commitChange(() => {
            const flagship = progress.barcos[0];
            const level = flagship[levelKey];
            if (level >= 5) return "Esta mejora ya alcanzó su nivel máximo.";
            const cost = getCost(level);
            if (progress.madera < cost.wood || progress.oro < cost.gold) {
                return `Necesitas ${cost.wood} madera y ${cost.gold} oro para esta mejora.`;
            }
            progress.madera -= cost.wood;
            progress.oro -= cost.gold;
            flagship[levelKey] += 1;
            return null;
        }, successMessage);
    }

    async function initialize() {
        try {
            await TLS.storage.initialize();
            const savedProgress = await TLS.storage.get("player", "progress");
            if (savedProgress && typeof savedProgress === "object") {
                const ships = Array.isArray(savedProgress.barcos)
                    ? savedProgress.barcos
                        .filter((ship) => ship && Number.isSafeInteger(ship.id) && ship.id > 0)
                        .map((ship) => ({
                            id: ship.id,
                            hullLevel: Number.isSafeInteger(ship.hullLevel) ? Math.max(0, Math.min(5, ship.hullLevel)) : 0,
                            cannonLevel: Number.isSafeInteger(ship.cannonLevel) ? Math.max(0, Math.min(5, ship.cannonLevel)) : 0,
                            speedLevel: Number.isSafeInteger(ship.speedLevel) ? Math.max(0, Math.min(5, ship.speedLevel)) : 0,
                        }))
                    : [];
                progress = {
                    ...progress,
                    tripulacion: Number.isFinite(savedProgress.tripulacion)
                        ? Math.max(0, savedProgress.tripulacion)
                        : progress.tripulacion,
                    oro: Number.isFinite(savedProgress.oro) ? Math.max(0, savedProgress.oro) : progress.oro,
                    madera: Number.isFinite(savedProgress.madera) ? Math.max(0, savedProgress.madera) : progress.madera,
                    vida: Number.isFinite(savedProgress.vida)
                        ? Math.max(0, Math.min(100, savedProgress.vida))
                        : progress.vida,
                    municion: Number.isFinite(savedProgress.municion)
                        ? Math.max(0, savedProgress.municion)
                        : progress.municion,
                    barcos: ships.length > 0 ? ships : progress.barcos,
                };
                progress.tripulacion = Math.min(progress.tripulacion, progress.barcos.length * 100);
            }

            render();
            setStatus("Tu flota está lista para el servicio.");
            document.getElementById("repair-button").addEventListener("click", repairShip);
            document.getElementById("build-ship-button").addEventListener("click", buildShip);
            document.getElementById("upgrade-hull-button").addEventListener("click", () =>
                upgradeShip("hullLevel", "¡Casco mejorado! Recibirás menos daño enemigo.")
            );
            document.getElementById("upgrade-cannons-button").addEventListener("click", () =>
                upgradeShip("cannonLevel", "¡Cañones mejorados! Tus disparos causarán más daño.")
            );
            document.getElementById("upgrade-sails-button").addEventListener("click", () =>
                upgradeShip("speedLevel", "¡Velas mejoradas! Tu barco navegará más rápido.")
            );
        } catch (error) {
            console.error(error);
            setStatus("No se pudo cargar el astillero. Revisa el almacenamiento del navegador e inténtalo de nuevo.");
        }
    }

    return { initialize };
})();

TLS.shipyard.initialize();
