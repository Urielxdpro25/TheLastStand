TLS.factions = (() => {
    function initialize(loadedFactions, loadedFactionShips, savedFactionShips, savedHostileFactionIds) {
        enemyPatrols = [];
        patrolSpawnCount = 0;
        lastPatrolSpawnAt = Date.now();
        hostileFactionIds = new Set(savedHostileFactionIds);
        factions = loadedFactions.map((faction) => ({
            ...faction,
            hostileToPlayer: hostileFactionIds.has(faction.id),
        }));
        factionShips = factions.map((faction) => {
            const shipTemplate = loadedFactionShips.find((ship) => ship.faccionId === faction.id);
            if (!shipTemplate) {
                throw new Error(`No se encontró un barco para la facción ${faction.nombre}`);
            }

            const savedShip = savedFactionShips[faction.id] || {};
            const angle = (Math.PI * 2 * (faction.id - 1)) / factions.length;
            const image = new Image();
            image.onerror = () => {
                image.onerror = null;
                image.src = "barco.png";
            };
            image.src = `src/sprites/${factionShipImageNames[faction.id] || "calavera-marron.png"}`;

            return {
                ...shipTemplate,
                factionId: faction.id,
                factionName: faction.nombre,
                faction,
                worldX: Number.isFinite(savedShip.x) ? savedShip.x : Math.cos(angle) * 10_000,
                worldY: Number.isFinite(savedShip.y) ? savedShip.y : Math.sin(angle) * 10_000,
                currentHealth: Number.isFinite(savedShip.vida)
                    ? Math.max(0, Math.min(shipTemplate.vida, savedShip.vida))
                    : shipTemplate.vida,
                maxHealth: shipTemplate.vida,
                speed: Math.max(1.5, (shipTemplate.velocidad / 100) * 3.2),
                width: 76,
                height: 76,
                sunk: savedShip.hundido === true || savedShip.vida === 0,
                lastAttackAt: 0,
                image,
            };
        });
    }

    function saveFactionShips() {
        const factionShipProgress = {};
        factionShips.forEach((ship) => {
            factionShipProgress[ship.factionId] = {
                x: ship.worldX,
                y: ship.worldY,
                vida: ship.currentHealth,
                hundido: ship.sunk,
            };
        });
        TLS.storage.save("factions", "ships", factionShipProgress);
    }

    function setFactionHostile(factionId) {
        const faction = factions.find((item) => item.id === factionId);
        if (!faction || faction.hostileToPlayer) return;

        faction.hostileToPlayer = true;
        hostileFactionIds.add(factionId);
        TLS.storage.save("factions", "hostileIds", [...hostileFactionIds]);
        saveFactionShips();
        TLS.ui.setStatus(`${faction.nombre} te declara la guerra.`);
    }

    function moveFactionShip(ship, targetX, targetY, stopDistance) {
        const dx = targetX - ship.worldX;
        const dy = targetY - ship.worldY;
        const distance = Math.hypot(dx, dy);
        if (distance > stopDistance) {
            ship.worldX += (dx / distance) * ship.speed;
            ship.worldY += (dy / distance) * ship.speed;
        }
        return distance;
    }

    function getFactionDamage(attacker, defenderDefense) {
        return Math.max(4, Math.round(attacker.ataque / 35 - defenderDefense / 100));
    }

    function spawnEnemyPatrols(now, playerCenterX, playerCenterY) {
        if (now - lastPatrolSpawnAt < PATROL_INTERVAL_MS || factionShips.length === 0) return;

        for (let index = 0; index < PATROL_COUNT; index++) {
            const template = factionShips[(patrolSpawnCount + index) % factionShips.length];
            const angle = (Math.PI * 2 * (patrolSpawnCount + index)) / factionShips.length;
            const radius = PATROL_ORBIT_RADIUS + index * 90;
            enemyPatrols.push({
                ...template,
                patrolId: `patrol-${patrolSpawnCount}-${index}`,
                patrolIndex: patrolSpawnCount + index,
                nombre: `${template.nombre} de patrulla`,
                worldX: playerCenterX + Math.cos(angle) * radius,
                worldY: playerCenterY + Math.sin(angle) * radius,
                currentHealth: template.maxHealth,
                maxHealth: template.maxHealth,
                sunk: false,
                hostileToPlayer: true,
                isPatrol: true,
                lastAttackAt: 0,
            });
        }

        patrolSpawnCount += PATROL_COUNT;
        lastPatrolSpawnAt = now;
        TLS.ui.setStatus("Una patrulla enemiga apareció cerca de tu barco.");
    }

    function updateEnemyPatrols(now, playerCenterX, playerCenterY) {
        spawnEnemyPatrols(now, playerCenterX, playerCenterY);

        for (const patrol of enemyPatrols) {
            if (patrol.sunk) continue;

            const orbitAngle = now / 9000 + patrol.patrolIndex * 2.1;
            const targetX = playerCenterX + Math.cos(orbitAngle) * PATROL_ORBIT_RADIUS;
            const targetY = playerCenterY + Math.sin(orbitAngle) * PATROL_ORBIT_RADIUS;
            moveFactionShip(patrol, targetX, targetY, 80);

            const distanceToPlayer = Math.hypot(
                playerCenterX - patrol.worldX,
                playerCenterY - patrol.worldY
            );
            if (
                distanceToPlayer > PATROL_ATTACK_RANGE ||
                now - patrol.lastAttackAt < 1800
            ) {
                continue;
            }

            const dx = playerCenterX - patrol.worldX;
            const dy = playerCenterY - patrol.worldY;
            const distance = Math.hypot(dx, dy) || 1;
            enemyProjectiles.push({
                factionName: patrol.factionName,
                damage: Math.max(4, Math.round(patrol.ataque / 50)),
                size: 12,
                x: patrol.worldX,
                y: patrol.worldY,
                vx: (dx / distance) * 8,
                vy: (dy / distance) * 8,
            });
            patrol.lastAttackAt = now;
        }
    }

    function updateIslandDefenses(allIslands, now, playerCenterX, playerCenterY) {
        for (const isla of allIslands) {
            const garrison = isla.guarnicion;
            if (isla.dueno !== "Jugador" || !garrison || garrison.canones < 1) continue;
            if (now - (lastIslandCannonAttackAt[isla.id] || 0) < 2000) continue;

            const target = factionShips
                .filter((ship) => !ship.sunk)
                .map((ship) => ({
                    ship,
                    distance: Math.hypot(ship.worldX - isla.worldX, ship.worldY - isla.worldY),
                }))
                .filter(({ distance }) => distance <= TLS.config.ISLAND_CANNON_RANGE)
                .sort((a, b) => a.distance - b.distance)[0];
            if (!target) continue;

            setFactionHostile(target.ship.factionId);
            target.ship.currentHealth = Math.max(
                0,
                target.ship.currentHealth - garrison.canones * TLS.config.ISLAND_CANNON_DAMAGE
            );
            target.ship.sunk = target.ship.currentHealth === 0;
            lastIslandCannonAttackAt[isla.id] = now;
            TLS.fx.tracer(isla.worldX, isla.worldY, target.ship.worldX, target.ship.worldY);
            if (target.ship.sunk) TLS.fx.sinkReward(target.ship);
            saveFactionShips();

            if (Math.hypot(playerCenterX - isla.worldX, playerCenterY - isla.worldY) <= TLS.config.ISLAND_CANNON_RANGE * 2) {
                TLS.ui.setStatus(
                    target.ship.sunk
                        ? `¡Los cañones de ${isla.nombre} hundieron a ${target.ship.nombre}!`
                        : `Los cañones de ${isla.nombre} impactaron a ${target.ship.nombre}.`
                );
            }
        }
    }

    function updateFactionShips(allIslands, now, playerCenterX, playerCenterY) {
        updateEnemyPatrols(now, playerCenterX, playerCenterY);

        for (const ship of factionShips) {
            if (ship.sunk) continue;

            if (ship.faction.hostileToPlayer) {
                const distanceToPlayer = moveFactionShip(
                    ship,
                    playerCenterX,
                    playerCenterY,
                    FACTION_ATTACK_RANGE * .65
                );
                if (distanceToPlayer <= FACTION_ATTACK_RANGE && now - ship.lastAttackAt >= 1800) {
                    const projectileSpeed = 8;
                    const dx = playerCenterX - ship.worldX;
                    const dy = playerCenterY - ship.worldY;
                    const distance = Math.hypot(dx, dy) || 1;
                    enemyProjectiles.push({
                        factionName: ship.factionName,
                        damage: Math.max(4, Math.round(ship.ataque / 50)),
                        size: 12,
                        x: ship.worldX,
                        y: ship.worldY,
                        vx: (dx / distance) * projectileSpeed,
                        vy: (dy / distance) * projectileSpeed,
                    });
                    ship.lastAttackAt = now;
                }
                continue;
            }

            let nearbyRival = null;
            let nearestRivalDistance = FACTION_RIVAL_RANGE;
            for (const rival of factionShips) {
                if (
                    rival.sunk ||
                    rival === ship ||
                    !(ship.enemigos || []).includes(rival.factionId)
                ) {
                    continue;
                }
                const distance = Math.hypot(rival.worldX - ship.worldX, rival.worldY - ship.worldY);
                if (distance < nearestRivalDistance) {
                    nearbyRival = rival;
                    nearestRivalDistance = distance;
                }
            }

            if (nearbyRival) {
                if (nearestRivalDistance > 420) {
                    moveFactionShip(ship, nearbyRival.worldX, nearbyRival.worldY, 420);
                } else if (now - ship.lastAttackAt >= 1600) {
                    nearbyRival.currentHealth = Math.max(
                        0,
                        nearbyRival.currentHealth - getFactionDamage(ship, nearbyRival.defensa)
                    );
                    nearbyRival.sunk = nearbyRival.currentHealth === 0;
                    ship.lastAttackAt = now;
                    saveFactionShips();
                }
                continue;
            }

            let targetIsland = null;
            let nearestIslandDistance = Infinity;
            for (const isla of allIslands) {
                if (isla.dueno) continue;
                const distance = Math.hypot(isla.worldX - ship.worldX, isla.worldY - ship.worldY);
                if (distance < nearestIslandDistance) {
                    targetIsland = isla;
                    nearestIslandDistance = distance;
                }
            }

            if (targetIsland) {
                if (nearestIslandDistance <= FACTION_CAPTURE_RANGE) {
                    targetIsland.dueno = ship.factionName;
                    targetIsland.faccionId = ship.factionId;
                    TLS.world.saveProgress();
                    saveFactionShips();
                    if (Math.hypot(playerCenterX - targetIsland.worldX, playerCenterY - targetIsland.worldY) < FACTION_RIVAL_RANGE) {
                        TLS.ui.setStatus(`${ship.factionName} conquistó ${targetIsland.nombre}.`);
                    }
                } else {
                    moveFactionShip(ship, targetIsland.worldX, targetIsland.worldY, FACTION_CAPTURE_RANGE);
                }
                continue;
            }

            let defendedIsland = null;
            let nearestDefendedDistance = Infinity;
            for (const isla of allIslands) {
                if (isla.dueno !== ship.factionName) continue;
                const distance = Math.hypot(isla.worldX - ship.worldX, isla.worldY - ship.worldY);
                if (distance < nearestDefendedDistance) {
                    defendedIsland = isla;
                    nearestDefendedDistance = distance;
                }
            }
            if (defendedIsland) {
                const patrolAngle = now / 5000 + ship.factionId;
                moveFactionShip(
                    ship,
                    defendedIsland.worldX + Math.cos(patrolAngle) * 320,
                    defendedIsland.worldY + Math.sin(patrolAngle) * 320,
                    40
                );
            }
        }

        updateIslandDefenses(allIslands, now, playerCenterX, playerCenterY);

        if (now - lastFactionStateSaveAt >= 5000) {
            saveFactionShips();
            lastFactionStateSaveAt = now;
        }
    }

    return { initialize, saveFactionShips, setFactionHostile, updateFactionShips };
})();
