TLS.player = (() => {
    function produceFillerResources() {
        const now = Date.now();
        const elapsedMs = now - lastFillerProductionAt;
        lastFillerProductionAt = now;
        if (elapsedMs <= 0) return;
        if (ownedFillerIslandCount === 0) {
            fillerProductionProgressMs = 0;
            return;
        }

        fillerProductionProgressMs += elapsedMs * ownedFillerIslandCount;
        const productionTicks = Math.floor(fillerProductionProgressMs / RESOURCE_TICK_MS);
        if (productionTicks === 0) return;

        fillerProductionProgressMs -= productionTicks * RESOURCE_TICK_MS;
        oro += productionTicks * FILLER_GOLD_PER_MINUTE;
        madera += productionTicks * FILLER_WOOD_PER_MINUTE;
        TLS.ui.updateHud();
        TLS.world.saveProgress();
    }

    function conquerNearestIsland() {
        if (!nearestIsland) {
            TLS.ui.setStatus("No hay ninguna isla cerca.");
            return;
        }

        if (nearestIsland.dueno === "Jugador") {
            TLS.ui.setStatus(`${nearestIsland.nombre} ya está bajo tu mando.`);
            return;
        }

        if (!nearestIsland.relleno) {
            const nextIsland = islands.find((isla) => isla.dueno !== "Jugador");
            if (nextIsland && nextIsland !== nearestIsland) {
                TLS.ui.setStatus(`Primero conquista ${nextIsland.nombre}.`);
                return;
            }
        }

        const islandFaction = factions.find((faction) => faction.nombre === nearestIsland.dueno);
        if (islandFaction) {
            TLS.factions.setFactionHostile(islandFaction.id);
            const defender = factionShips.find((ship) => ship.factionId === islandFaction.id);
            if (
                defender &&
                !defender.sunk &&
                Math.hypot(defender.worldX - nearestIsland.worldX, defender.worldY - nearestIsland.worldY) <= FACTION_DEFENSE_RADIUS
            ) {
                TLS.ui.setStatus(`${islandFaction.nombre} defiende ${nearestIsland.nombre}. Derrota su barco primero.`);
                return;
            }
        }

        if (hombres < nearestIsland.tripulacion) {
            TLS.ui.setStatus(`Necesitas ${nearestIsland.tripulacion} tripulantes para conquistar ${nearestIsland.nombre}.`);
            return;
        }

        nearestIsland.dueno = "Jugador";
        const recruitedMen = Math.min(5, playerShips.length * MAX_CREW_PER_SHIP - hombres);
        if (!firstCapturedIslandId) {
            firstCapturedIslandId = nearestIsland.id;
            firstCapturedIsland = {
                id: nearestIsland.id,
                nombre: nearestIsland.nombre,
                worldX: nearestIsland.worldX,
                worldY: nearestIsland.worldY,
                width: nearestIsland.width,
            };
            TLS.storage.save("islands", "firstCapturedIsland", firstCapturedIsland);
        }
        if (nearestIsland.relleno) ownedFillerIslandCount += 1;
        oro += nearestIsland.loot.oro || 0;
        madera += nearestIsland.loot.madera || 0;
        hombres += recruitedMen;
        life = Math.min(100, life + 10);
        balas = Math.min(100, balas + 25);
        TLS.world.saveProgress();
        TLS.ui.updateHud();
        if (nearestIsland.relleno) {
            TLS.ui.setStatus(`¡Conquistaste ${nearestIsland.nombre}! Produce ${FILLER_GOLD_PER_MINUTE} oro y ${FILLER_WOOD_PER_MINUTE} madera por minuto.`);
        } else {
            const lootMessage = `+${nearestIsland.loot.oro || 0} oro, +${nearestIsland.loot.madera || 0} madera`;
            TLS.ui.setStatus(
                recruitedMen < 5
                    ? `¡Conquistaste ${nearestIsland.nombre}! ${lootMessage}. Tu flota llegó a su capacidad de ${playerShips.length * MAX_CREW_PER_SHIP} tripulantes; construye otro barco en el astillero.`
                    : `¡Conquistaste ${nearestIsland.nombre}! ${lootMessage}.`
            );
        }
    }

    async function leaveMenOnIsland() {
        if (!nearestIsland || nearestIsland.dueno !== "Jugador") {
            TLS.ui.setStatus("Acércate a una isla conquistada para dejar tripulantes.");
            return;
        }

        const count = Number(document.getElementById("garrison-count").value);
        if (!Number.isSafeInteger(count) || count < 1 || count > hombres) {
            TLS.ui.setStatus(`Indica entre 1 y ${hombres} tripulantes para dejar en la isla.`);
            return;
        }

        const previousMen = hombres;
        const garrison = nearestIsland.guarnicion || { hombres: 0, canones: 0 };
        const previousGarrisonMen = garrison.hombres;
        nearestIsland.guarnicion = { ...garrison, hombres: garrison.hombres + count };
        islandGarrisons[nearestIsland.id] = nearestIsland.guarnicion;
        hombres -= count;
        TLS.ui.updateHud();
        if (!(await TLS.world.saveProgress())) {
            nearestIsland.guarnicion.hombres = previousGarrisonMen;
            islandGarrisons[nearestIsland.id] = nearestIsland.guarnicion;
            hombres = previousMen;
            TLS.ui.updateHud();
            TLS.ui.setStatus("No se pudo guardar la guarnición; los tripulantes volvieron al barco.");
            return;
        }
        TLS.ui.setStatus(`Dejaste ${count} tripulantes defendiendo ${nearestIsland.nombre}. Puedes construir cañones en la isla.`);
    }

    async function buildIslandCannon() {
        if (!nearestIsland || nearestIsland.dueno !== "Jugador") {
            TLS.ui.setStatus("Acércate a una isla conquistada para construir cañones.");
            return;
        }
        const garrison = nearestIsland.guarnicion || { hombres: 0, canones: 0 };
        const requiredGarrison = (garrison.canones + 1) * 5;
        if (garrison.hombres < requiredGarrison) {
            TLS.ui.setStatus(`Necesitas ${requiredGarrison} tripulantes en ${nearestIsland.nombre} para operar ${garrison.canones + 1} cañón(es).`);
            return;
        }
        if (madera < TLS.config.CANNON_WOOD_COST || oro < TLS.config.CANNON_GOLD_COST) {
            TLS.ui.setStatus(`Un cañón cuesta ${TLS.config.CANNON_WOOD_COST} madera y ${TLS.config.CANNON_GOLD_COST} oro.`);
            return;
        }

        madera -= TLS.config.CANNON_WOOD_COST;
        oro -= TLS.config.CANNON_GOLD_COST;
        nearestIsland.guarnicion = { ...garrison, canones: garrison.canones + 1 };
        islandGarrisons[nearestIsland.id] = nearestIsland.guarnicion;
        TLS.ui.updateHud();
        if (!(await TLS.world.saveProgress())) {
            madera += TLS.config.CANNON_WOOD_COST;
            oro += TLS.config.CANNON_GOLD_COST;
            nearestIsland.guarnicion.canones = garrison.canones;
            islandGarrisons[nearestIsland.id] = nearestIsland.guarnicion;
            TLS.ui.updateHud();
            TLS.ui.setStatus("No se pudo guardar la mejora; se devolvieron los recursos.");
            return;
        }
        TLS.ui.setStatus(`Construiste un cañón en ${nearestIsland.nombre}. Sus defensas atacarán barcos enemigos cercanos.`);
    }

    function shootBullet() {
        if (Date.now() >= nextShootTime && balas > 0) {
            bullets.push({
                x: ship.x + ship.width / 2 - 5,
                y: ship.y + ship.height / 2 - 5,
                vx: shootDirection.x * 8,
                vy: shootDirection.y * 8,
                size: 10,
                damage: PLAYER_CANNON_DAMAGE + playerShips[0].cannonLevel * 180,
            });
            balas -= 1;
            document.getElementById("ammo-value").textContent = balas;
            nextShootTime = Date.now() + shootCooldown;
        }
    }

    function update() {
        if (moveKeys.ArrowUp) ship.y -= ship.speed;
        if (moveKeys.ArrowDown) ship.y += ship.speed;
        if (moveKeys.ArrowLeft) ship.x -= ship.speed;
        if (moveKeys.ArrowRight) ship.x += ship.speed;

        TLS.world.generateNearbyChunks();

        world.cameraX = ship.x + ship.width / 2 - canvas.width / 2;
        world.cameraY = ship.y + ship.height / 2 - canvas.height / 2;

        nearestIsland = null;
        let nearestDistance = 92;
        const shipCenterX = ship.x + ship.width / 2;
        const shipCenterY = ship.y + ship.height / 2;
        const allIslands = islands.concat(fillerIslands);

        allIslands.forEach((isla) => {
            const islandCenterX = isla.worldX;
            const islandCenterY = isla.worldY;
            const distance = Math.hypot(shipCenterX - islandCenterX, shipCenterY - islandCenterY);

            if (distance <= ISLAND_DISCOVERY_RADIUS) TLS.world.discoverIsland(isla);
            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestIsland = isla;
            }
        });

        const now = Date.now();
        TLS.factions.updateFactionShips(allIslands, now, shipCenterX, shipCenterY);
        if (now - lastCoordinateUpdateAt >= 250) {
            document.getElementById("coordinates-value").textContent =
                `Barco: X ${Math.round(shipCenterX)}, Y ${Math.round(shipCenterY)}`;
            lastCoordinateUpdateAt = now;
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
            const bullet = bullets[i];
            bullet.x += bullet.vx;
            bullet.y += bullet.vy;

            const target = factionShips.find((ship) =>
                !ship.sunk &&
                Math.hypot(
                    bullet.x + bullet.size / 2 - ship.worldX,
                    bullet.y + bullet.size / 2 - ship.worldY
                ) < ship.width * .4
            );
            if (target) {
                TLS.factions.setFactionHostile(target.factionId);
                const damage = Math.max(120, bullet.damage - target.defensa * .25);
                target.currentHealth = Math.max(0, target.currentHealth - damage);
                target.sunk = target.currentHealth === 0;
                bullets.splice(i, 1);
                TLS.factions.saveFactionShips();
                TLS.ui.setStatus(
                    target.sunk
                        ? `¡Hundiste a ${target.nombre}! ${target.factionName} perdió su barco.`
                        : `Impactaste a ${target.nombre} (${target.currentHealth}/${target.maxHealth} de vida).`
                );
                continue;
            }

            if (
                Math.hypot(
                    bullet.x - (ship.x + ship.width / 2),
                    bullet.y - (ship.y + ship.height / 2)
                ) > 2500
            ) {
                bullets.splice(i, 1);
            }
        }

        for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
            const projectile = enemyProjectiles[i];
            projectile.x += projectile.vx;
            projectile.y += projectile.vy;

            if (
                Math.hypot(
                    projectile.x - shipCenterX,
                    projectile.y - shipCenterY
                ) < ship.width * .4
            ) {
                const damageReduction = Math.min(.5, playerShips[0].hullLevel * .1);
                const damageReceived = Math.max(1, Math.round(projectile.damage * (1 - damageReduction)));
                life = Math.max(0, life - damageReceived);
                enemyProjectiles.splice(i, 1);
                TLS.ui.updateHud();
                TLS.world.saveProgress();
                TLS.ui.setStatus(`${projectile.factionName} te alcanzó. -${damageReceived} de vida.`);
                if (life === 0) TLS.storage.recoverAtFirstIsland();
                continue;
            }

            if (
                Math.hypot(projectile.x - shipCenterX, projectile.y - shipCenterY) > 2500
            ) {
                enemyProjectiles.splice(i, 1);
            }
        }
    }

    return {
        produceFillerResources,
        conquerNearestIsland,
        leaveMenOnIsland,
        buildIslandCannon,
        shootBullet,
        update,
    };
})();
