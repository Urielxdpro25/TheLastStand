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

    async function receiveMapFromMerchant() {
        if (!nearestMerchant) return false;

        const targetIsland = islands.find((isla) => isla.id === nearestMerchant.islandId);
        if (!targetIsland) {
            TLS.ui.setStatus("Este barco mercante no tiene un mapa disponible.");
            return true;
        }
        if (ownedMapIds[targetIsland.id] === true) {
            TLS.ui.setStatus(`Ya tienes el mapa de ${targetIsland.nombre}.`);
            return true;
        }

        const previousMapState = ownedMapIds[targetIsland.id];
        const previousDiscoveryState = targetIsland.descubierta;
        ownedMapIds[targetIsland.id] = true;
        targetIsland.descubierta = true;
        discoveredIslandIds[targetIsland.id] = true;
        const saveResults = await Promise.all([
            TLS.storage.save("islands", "maps", ownedMapIds),
            TLS.storage.save("islands", "discovered", discoveredIslandIds),
        ]);
        if (!saveResults.every(Boolean)) {
            if (previousMapState === undefined) delete ownedMapIds[targetIsland.id];
            else ownedMapIds[targetIsland.id] = previousMapState;
            targetIsland.descubierta = previousDiscoveryState;
            if (previousDiscoveryState) discoveredIslandIds[targetIsland.id] = true;
            else delete discoveredIslandIds[targetIsland.id];
            TLS.ui.setStatus("No se pudo guardar el mapa; inténtalo de nuevo.");
            return true;
        }

        TLS.ui.updateMaps();
        TLS.ui.setStatus(`El barco mercante te entregó el mapa de ${targetIsland.nombre}. Coordenadas: X ${Math.round(targetIsland.worldX)}, Y ${Math.round(targetIsland.worldY)}.`);
        return true;
    }

    async function conquerNearestIsland() {
        if (await receiveMapFromMerchant()) return;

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
        const ironLoot = nearestIsland.loot.hierro || Math.max(5, nearestIsland.nivel * 10);
        hierro += ironLoot;
        hombres += recruitedMen;
        life = Math.min(100, life + 10);
        balas = Math.min(100, balas + 25);
        TLS.world.saveProgress();
        TLS.ui.updateHud();
        TLS.ui.updateOwnedIslands();
        if (nearestIsland.relleno) {
            TLS.ui.setStatus(`¡Conquistaste ${nearestIsland.nombre}! +${ironLoot} hierro. Produce ${FILLER_GOLD_PER_MINUTE} oro y ${FILLER_WOOD_PER_MINUTE} madera por minuto.`);
        } else {
            const lootMessage = `+${nearestIsland.loot.oro || 0} oro, +${nearestIsland.loot.madera || 0} madera, +${ironLoot} hierro`;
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
        TLS.ui.updateOwnedIslands();
        TLS.ui.setStatus(`Construiste un cañón en ${nearestIsland.nombre}. Sus defensas atacarán barcos enemigos cercanos.`);
    }

    async function assignCompanionToIsland() {
        const selectedShipId = Number(document.getElementById("guard-ship-select").value);
        const companion = playerShips.find((playerShip) => playerShip.id === selectedShipId && playerShip.id !== playerShips[0].id);
        const islandId = document.getElementById("guard-island-select").value;
        const island = islands.concat(fillerIslands).find((candidate) =>
            String(candidate.id) === islandId && candidate.dueno === "Jugador"
        );
        if (!companion || !island) {
            TLS.ui.setStatus("Elige un barco compañero y una isla conquistada.");
            return;
        }

        const previousIslandId = companion.guardIslandId;
        companion.guardIslandId = island.id;
        if (!(await TLS.world.saveProgress())) {
            companion.guardIslandId = previousIslandId;
            TLS.ui.setStatus("No se pudo guardar la orden; el barco mantiene su misión anterior.");
            return;
        }
        TLS.ui.updateOwnedIslands();
        TLS.ui.setStatus(`El barco ${companion.id} va a proteger ${island.nombre}.`);
    }

    async function recallCompanion() {
        const selectedShipId = Number(document.getElementById("guard-ship-select").value);
        const companion = playerShips.find((playerShip) => playerShip.id === selectedShipId && playerShip.id !== playerShips[0].id);
        if (!companion) {
            TLS.ui.setStatus("Construye un barco compañero para darle órdenes.");
            return;
        }
        const previousIslandId = companion.guardIslandId;
        companion.guardIslandId = null;
        if (!(await TLS.world.saveProgress())) {
            companion.guardIslandId = previousIslandId;
            TLS.ui.setStatus("No se pudo guardar la orden; el barco sigue protegiendo su isla.");
            return;
        }
        TLS.ui.updateOwnedIslands();
        TLS.ui.setStatus(`El barco ${companion.id} vuelve a escoltarte.`);
    }

    // Prioridad: punto marcado con clic/toque > enemigo hostil cercano > rumbo del barco.
    function aimDirection(point) {
        const centerX = ship.x + ship.width / 2;
        const centerY = ship.y + ship.height / 2;
        const target = point || TLS.fx.nearestHostile(centerX, centerY, 700);
        if (!target) return playerHeading;
        const dx = (target.x ?? target.worldX) - centerX;
        const dy = (target.y ?? target.worldY) - centerY;
        const length = Math.hypot(dx, dy) || 1;
        return { x: dx / length, y: dy / length };
    }

    function shootBullet(point) {
        if (Date.now() < nextShootTime) return;
        if (balas <= 0) {
            TLS.ui.setStatus("Sin munición. Tu tripulación está fabricando más...");
            return;
        }
        const aim = aimDirection(Number.isFinite(point?.x) ? point : null);
        const x = ship.x + ship.width / 2;
        const y = ship.y + ship.height / 2;
        bullets.push({
            x: x - 5,
            y: y - 5,
            vx: aim.x * 11,
            vy: aim.y * 11,
            size: 10,
            damage: PLAYER_CANNON_DAMAGE + playerShips[0].cannonLevel * 180,
        });
        TLS.fx.muzzle(x + aim.x * 40, y + aim.y * 40);
        balas -= 1;
        TLS.ui.updateHud();
        nextShootTime = Date.now() + shootCooldown;
    }

    function sail() {
        let inputX = (moveKeys.ArrowRight ? 1 : 0) - (moveKeys.ArrowLeft ? 1 : 0) + stick.x;
        let inputY = (moveKeys.ArrowDown ? 1 : 0) - (moveKeys.ArrowUp ? 1 : 0) + stick.y;
        const length = Math.hypot(inputX, inputY);
        if (length > 1) { inputX /= length; inputY /= length; }
        // El barco acelera y frena de a poco; en diagonal no va más rápido.
        const response = length ? .06 : .035;
        velocity.x += (inputX * ship.speed - velocity.x) * response;
        velocity.y += (inputY * ship.speed - velocity.y) * response;
        ship.x += velocity.x;
        ship.y += velocity.y;
        const speed = Math.hypot(velocity.x, velocity.y);
        if (speed > .4) {
            playerHeading.x = velocity.x / speed;
            playerHeading.y = velocity.y / speed;
            TLS.fx.wake(ship.x + ship.width / 2, ship.y + ship.height * .82, speed);
        }
    }

    function update() {
        sail();

        TLS.world.generateNearbyChunks();

        world.cameraX = ship.x + ship.width / 2 - canvas.width / 2;
        world.cameraY = ship.y + ship.height / 2 - canvas.height / 2;

        nearestIsland = null;
        nearestMerchant = null;
        let nearestDistance = 150;
        let nearestMerchantDistance = 135;
        const shipCenterX = ship.x + ship.width / 2;
        const shipCenterY = ship.y + ship.height / 2;
        const allIslands = islands.concat(fillerIslands);

        merchantShips.forEach((merchant) => {
            const distance = Math.hypot(shipCenterX - merchant.worldX, shipCenterY - merchant.worldY);
            if (distance < nearestMerchantDistance) {
                nearestMerchantDistance = distance;
                nearestMerchant = merchant;
            }
        });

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

        document.getElementById("garrison-panel").hidden = nearestIsland?.dueno !== "Jugador";

        const now = Date.now();
        TLS.factions.updateFactionShips(allIslands, now, shipCenterX, shipCenterY);
        updateCompanionShips(allIslands, now, shipCenterX, shipCenterY);
        if (now - lastCoordinateUpdateAt >= 250) {
            document.getElementById("coordinates-value").textContent =
                `Barco: X ${Math.round(shipCenterX)}, Y ${Math.round(shipCenterY)}`;
            lastCoordinateUpdateAt = now;
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
            const bullet = bullets[i];
            bullet.x += bullet.vx;
            bullet.y += bullet.vy;

            const target = factionShips.concat(enemyPatrols).find((ship) =>
                !ship.sunk &&
                Math.hypot(
                    bullet.x + bullet.size / 2 - ship.worldX,
                    bullet.y + bullet.size / 2 - ship.worldY
                ) < ship.width * .4
            );
            if (target) {
                TLS.fx.hit(target.worldX, target.worldY, Math.round(Math.max(120, bullet.damage - target.defensa * .25)));
                if (!target.isPatrol) TLS.factions.setFactionHostile(target.factionId);
                const damage = Math.max(120, bullet.damage - target.defensa * .25);
                target.currentHealth = Math.max(0, target.currentHealth - damage);
                target.sunk = target.currentHealth === 0;
                bullets.splice(i, 1);
                if (target.sunk) TLS.fx.sinkReward(target);
                TLS.factions.saveFactionShips();
                if (!target.sunk) TLS.ui.setStatus(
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

            if (hitCompanion(projectile)) {
                enemyProjectiles.splice(i, 1);
                continue;
            }

            if (Math.hypot(projectile.x - shipCenterX, projectile.y - shipCenterY) < ship.width * .4) {
                const damageReduction = Math.min(.5, playerShips[0].hullLevel * .1);
                const damageReceived = Math.max(1, Math.round(projectile.damage * (1 - damageReduction)));
                life = Math.max(0, life - damageReceived);
                enemyProjectiles.splice(i, 1);
                TLS.fx.playerHit(shipCenterX, shipCenterY, damageReceived);
                TLS.ui.updateHud();
                TLS.world.saveProgress();
                TLS.ui.setStatus(`${projectile.factionName} te alcanzó. -${damageReceived} de vida.`);
                if (life === 0) {
                    TLS.storage.recoverAtFirstIsland();
                    velocity.x = velocity.y = 0;
                    enemyProjectiles.length = 0;
                    break;
                }
                continue;
            }

            if (
                Math.hypot(projectile.x - shipCenterX, projectile.y - shipCenterY) > 2500
            ) {
                enemyProjectiles.splice(i, 1);
            }
        }
    }

    function updateCompanionShips(allIslands, now, playerCenterX, playerCenterY) {
        playerShips.slice(1).forEach((companion, index) => {
            if (companion.currentHealth <= 0) return;
            let targetX;
            let targetY;
            let guardIsland = null;
            if (companion.guardIslandId !== null && companion.guardIslandId !== undefined) {
                const assignedIsland = allIslands.find((island) => island.id === companion.guardIslandId);
                if (assignedIsland && assignedIsland.dueno !== "Jugador") companion.guardIslandId = null;
                else guardIsland = assignedIsland || null;
            }

            if (guardIsland) {
                targetX = guardIsland.worldX + Math.cos(index * 2.4) * 150;
                targetY = guardIsland.worldY + Math.sin(index * 2.4) * 150;
            } else {
                const behindX = playerCenterX - playerHeading.x * (150 + index * 75);
                const behindY = playerCenterY - playerHeading.y * (150 + index * 75);
                targetX = behindX - playerHeading.y * ((index % 2 ? 1 : -1) * 55);
                targetY = behindY + playerHeading.x * ((index % 2 ? 1 : -1) * 55);
            }

            const distanceToTarget = Math.hypot(targetX - companion.worldX, targetY - companion.worldY);
            const companionSpeed = 3.5 + companion.speedLevel * .5;
            if (distanceToTarget > 45) {
                companion.worldX += ((targetX - companion.worldX) / distanceToTarget) * Math.min(companionSpeed, distanceToTarget);
                companion.worldY += ((targetY - companion.worldY) / distanceToTarget) * Math.min(companionSpeed, distanceToTarget);
            }

            if (now - (companion.lastAttackAt || 0) < TLS.config.COMPANION_ATTACK_COOLDOWN) return;
            const target = factionShips.concat(enemyPatrols)
                .filter((factionShip) =>
                    !factionShip.sunk &&
                    (factionShip.faction.hostileToPlayer || factionShip.isPatrol)
                )
                .map((factionShip) => ({
                    ship: factionShip,
                    distance: Math.hypot(factionShip.worldX - companion.worldX, factionShip.worldY - companion.worldY),
                }))
                .filter(({ distance }) => distance <= TLS.config.COMPANION_ATTACK_RANGE)
                .filter(({ ship: enemy }) => !guardIsland || Math.hypot(enemy.worldX - guardIsland.worldX, enemy.worldY - guardIsland.worldY) <= TLS.config.ISLAND_CANNON_RANGE)
                .sort((a, b) => a.distance - b.distance)[0];
            if (!target) return;

            if (!target.ship.isPatrol) TLS.factions.setFactionHostile(target.ship.factionId);
            const damage = 160 + companion.cannonLevel * 100;
            target.ship.currentHealth = Math.max(0, target.ship.currentHealth - damage);
            target.ship.sunk = target.ship.currentHealth === 0;
            companion.lastAttackAt = now;
            TLS.fx.tracer(companion.worldX, companion.worldY, target.ship.worldX, target.ship.worldY);
            if (target.ship.sunk) TLS.fx.sinkReward(target.ship);
            TLS.factions.saveFactionShips();
            TLS.ui.setStatus(
                target.ship.sunk
                    ? `¡El barco compañero ${companion.id} hundió a ${target.ship.nombre}!`
                    : `El barco compañero ${companion.id} disparó a ${target.ship.nombre}.`
            );
        });
    }

    function hitCompanion(projectile) {
        const target = playerShips.slice(1).find((companion) =>
            companion.currentHealth > 0 &&
            Math.hypot(projectile.x - companion.worldX, projectile.y - companion.worldY) < 38
        );
        if (!target) return false;
        const maxHealth = 100 + target.hullLevel * 20;
        const damage = Math.max(5, Math.round(projectile.damage * (1 - target.hullLevel * .1)));
        target.currentHealth = Math.max(0, (Number.isFinite(target.currentHealth) ? target.currentHealth : maxHealth) - damage);
        TLS.world.saveProgress();
        TLS.ui.setStatus(target.currentHealth === 0
            ? `¡El barco compañero ${target.id} fue hundido! Repáralo en el astillero.`
            : `Un disparo alcanzó al barco compañero ${target.id}: ${target.currentHealth}/${maxHealth} de vida.`);
        return true;
    }

    return {
        produceFillerResources,
        conquerNearestIsland,
        leaveMenOnIsland,
        buildIslandCannon,
        assignCompanionToIsland,
        recallCompanion,
        shootBullet,
        update,
    };
})();
