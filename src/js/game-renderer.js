TLS.renderer = (() => {
    let oceanPattern = null;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const facing = new WeakMap();

    // Mosaico espejado (sin costuras) que se desplaza con la cámara.
    function drawOcean(time) {
        if (!oceanPattern && oceanImage.complete && oceanImage.naturalWidth) {
            const tile = document.createElement("canvas");
            tile.width = 1200;
            tile.height = 672;
            const t = tile.getContext("2d");
            for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
                t.save();
                t.translate(600, 336);
                t.scale(sx, sy);
                t.drawImage(oceanImage, -600, -336, 600, 336);
                t.restore();
            }
            oceanPattern = ctx.createPattern(tile, "repeat");
        }
        ctx.fillStyle = "#12607a";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.globalAlpha = .4;
        ctx.fillStyle = oceanPattern || "#16829a";
        ctx.translate(-(world.cameraX % 1200), -(world.cameraY % 672));
        ctx.fillRect(-1200, -672, canvas.width + 2400, canvas.height + 1344);
        ctx.restore();
        ctx.fillStyle = "rgba(4, 52, 78, .18)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Olas: una por celda del mundo, con fase propia.
        const cell = 170;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        for (let gx = Math.floor(world.cameraX / cell); gx * cell < world.cameraX + canvas.width; gx++) {
            for (let gy = Math.floor(world.cameraY / cell); gy * cell < world.cameraY + canvas.height; gy++) {
                const seed = Math.abs(Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453) % 1;
                const phase = Math.sin((still ? 0 : time / 900) + seed * 6.28);
                if (phase <= 0) continue;
                const x = gx * cell + seed * 130 - world.cameraX;
                const y = gy * cell + ((seed * 7) % 1) * 130 - world.cameraY;
                ctx.strokeStyle = `rgba(210, 244, 250, ${phase * .35})`;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.quadraticCurveTo(x + 11, y - 7, x + 22, y);
                ctx.quadraticCurveTo(x + 33, y - 7, x + 44, y);
                ctx.stroke();
            }
        }
    }

    // Dibuja un barco con su proporción real, meciéndose y mirando hacia donde navega.
    function drawShip(image, owner, x, y, worldX, size, facesRight, time) {
        if (!image.complete || !image.naturalWidth) return;
        const state = facing.get(owner) || { x: worldX, right: facesRight };
        if (Math.abs(worldX - state.x) > .3) {
            state.right = worldX > state.x;
            state.x = worldX;
        }
        facing.set(owner, state);
        const scale = size / Math.max(image.naturalWidth, image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        const bob = still ? 0 : Math.sin(time / 520 + size + worldX / 300);
        ctx.save();
        ctx.fillStyle = "rgba(2, 32, 48, .3)";
        ctx.beginPath();
        ctx.ellipse(x, y + height * .42, width * .44, height * .11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(x, y + bob * 2.5);
        ctx.rotate(bob * .025);
        if (state.right !== facesRight) ctx.scale(-1, 1);
        ctx.drawImage(image, -width / 2, -height / 2, width, height);
        ctx.restore();
    }

    function drawEffects() {
        const fx = TLS.fx;
        for (const t of fx.tracers) {
            const progress = 1 - t.life / 18;
            ctx.fillStyle = "#1b1b1f";
            ctx.beginPath();
            ctx.arc(
                t.fromX + (t.toX - t.fromX) * progress - world.cameraX,
                t.fromY + (t.toY - t.fromY) * progress - world.cameraY - Math.sin(progress * Math.PI) * 30,
                5, 0, Math.PI * 2
            );
            ctx.fill();
        }
        for (const p of fx.particles) {
            const alpha = p.life / p.maxLife;
            ctx.fillStyle = `rgba(${p.color}, ${alpha * .85})`;
            ctx.beginPath();
            ctx.arc(p.x - world.cameraX, p.y - world.cameraY, p.size * (1.6 - alpha * .6), 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function outlined(value, x, y, color, font) {
        ctx.font = font;
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(3, 20, 32, .9)";
        ctx.strokeText(value, x, y);
        ctx.fillStyle = color;
        ctx.fillText(value, x, y);
        ctx.textAlign = "start";
    }

    function drawOverlay() {
        for (const t of TLS.fx.texts) {
            ctx.globalAlpha = Math.min(1, t.life / 25);
            outlined(t.value, t.x - world.cameraX, t.y - world.cameraY, t.color, "bold 16px Georgia");
            ctx.globalAlpha = 1;
        }
        const centerX = ship.x + ship.width / 2 - world.cameraX;
        const centerY = ship.y + ship.height / 2 - world.cameraY;

        const prompt = nearestMerchant
            ? "E · Pedir mapa"
            : nearestIsland && nearestIsland.dueno !== "Jugador" ? "E · Conquistar" : null;
        if (prompt) outlined(prompt, centerX, centerY - 112, "#fff4c7", "bold 15px Arial");

        const goal = TLS.fx.objective();
        if (goal) {
            const dx = goal.x - (ship.x + ship.width / 2);
            const dy = goal.y - (ship.y + ship.height / 2);
            const distance = Math.hypot(dx, dy);
            if (distance > 260) {
                const angle = Math.atan2(dy, dx);
                const orbit = 105;
                ctx.save();
                ctx.translate(centerX + Math.cos(angle) * orbit, centerY + Math.sin(angle) * orbit);
                ctx.rotate(angle);
                ctx.fillStyle = "#ffd36f";
                ctx.strokeStyle = "#3a1d10";
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(16, 0);
                ctx.lineTo(-9, -11);
                ctx.lineTo(-3, 0);
                ctx.lineTo(-9, 11);
                ctx.closePath();
                ctx.stroke();
                ctx.fill();
                ctx.restore();
                const labelX = centerX + Math.cos(angle) * orbit;
                outlined(
                    `${goal.label} · ${Math.round(distance)}`,
                    Math.max(90, Math.min(canvas.width - 90, labelX)),
                    centerY + Math.sin(angle) * orbit + 32,
                    "#ffe3a3", "bold 12px Arial"
                );
            }
        }

        const vignette = ctx.createRadialGradient(
            canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) * .35,
            canvas.width / 2, canvas.height / 2, Math.hypot(canvas.width, canvas.height) * .6
        );
        const flash = Math.max(TLS.fx.damageFlash, life <= 25 ? .45 : 0);
        vignette.addColorStop(0, "rgba(0,0,0,0)");
        vignette.addColorStop(1, `rgba(${Math.round(190 * flash)}, 8, 18, ${.45 + flash * .35})`);
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    function draw() {
        const time = performance.now();
        drawOcean(time);
        ctx.save();
        const shake = still ? 0 : TLS.fx.shake;
        ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);

        islands.concat(fillerIslands).forEach((isla) => {
            const centerX = isla.worldX - world.cameraX;
            const centerY = isla.worldY - world.cameraY;
            const size = isla.width * 2;
            isla.x = centerX - size / 2;
            isla.y = centerY - size / 2;

            if (centerX < -size || centerX > canvas.width + size || centerY < -size || centerY > canvas.height + size) {
                return;
            }
            const conquered = isla.dueno === "Jugador";
            const islandFaction = factions.find((faction) => faction.nombre === isla.dueno);
            const image = isla.image;
            const ready = image.complete && image.naturalWidth > 0;
            const height = ready ? size * image.naturalHeight / image.naturalWidth : size * .7;
            const baseY = centerY + height * .34;

            // Aguas poco profundas y espuma alrededor de la isla.
            ctx.save();
            ctx.translate(centerX, baseY);
            ctx.scale(1, .36);
            const shallow = ctx.createRadialGradient(0, 0, size * .2, 0, 0, size * .72);
            shallow.addColorStop(0, "rgba(120, 232, 214, .75)");
            shallow.addColorStop(1, "rgba(120, 232, 214, 0)");
            ctx.fillStyle = shallow;
            ctx.beginPath();
            ctx.arc(0, 0, size * .72, 0, Math.PI * 2);
            ctx.fill();
            const pulse = still ? 0 : Math.sin(time / 700 + isla.worldX);
            ctx.strokeStyle = nearestIsland === isla ? "#ffe3a3" : `rgba(235, 252, 255, ${.35 + pulse * .12})`;
            ctx.lineWidth = nearestIsland === isla ? 7 : 4;
            ctx.setLineDash(nearestIsland === isla ? [18, 12] : [46, 26]);
            ctx.beginPath();
            ctx.arc(0, 0, size * .54 + pulse * 3, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            if (ready) {
                ctx.drawImage(image, isla.x, centerY - height / 2, size, height);
            }

            const labelY = baseY + size * .2 + 24;
            const hasCannons = isla.guarnicion?.canones > 0;
            const labelHeight = hasCannons ? 82 : isla.descubierta ? 64 : 50;
            ctx.fillStyle = "rgba(79, 47, 26, .94)";
            ctx.beginPath();
            ctx.roundRect(centerX - 82, labelY - labelHeight / 2, 164, labelHeight, 7);
            ctx.fill();
            ctx.strokeStyle = "#d3ae67";
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = "#fff0bd";
            ctx.strokeStyle = "rgba(3, 20, 32, .85)";
            ctx.lineWidth = 5;
            ctx.font = "bold 15px Georgia";
            ctx.textAlign = "center";
            const nameY = isla.descubierta ? labelY - 15 : labelY - 5;
            ctx.strokeText(isla.nombre, centerX, nameY);
            ctx.fillText(isla.nombre, centerX, nameY);
            ctx.fillStyle = conquered ? "#91ffc0" : islandFaction ? "#ff9e86" : "#ffe3a3";
            ctx.font = "bold 10px Arial";
            const ownershipLabel = conquered
                ? "CONQUISTADA"
                : islandFaction
                    ? `DE ${islandFaction.nombre}`
                    : `Nv. ${isla.nivel}`;
            ctx.fillText(ownershipLabel, centerX, isla.descubierta ? labelY + 3 : labelY + 13, 150);
            if (isla.descubierta) {
                ctx.fillStyle = "#e8d8ae";
                ctx.font = "bold 10px Arial";
                ctx.fillText(`X ${Math.round(isla.worldX)} · Y ${Math.round(isla.worldY)}`, centerX, labelY + 22);
            }
            if (hasCannons) {
                ctx.fillStyle = "#ffd36f";
                ctx.font = "bold 10px Arial";
                ctx.fillText(`CAÑONES: ${isla.guarnicion.canones}`, centerX, labelY + (isla.descubierta ? 35 : 22));
            }
            ctx.textAlign = "start";
        });

        merchantShips.forEach((merchant) => {
            const centerX = merchant.worldX - world.cameraX;
            const centerY = merchant.worldY - world.cameraY;
            if (
                centerX < -merchant.width ||
                centerX > canvas.width + merchant.width ||
                centerY < -merchant.height ||
                centerY > canvas.height + merchant.height
            ) {
                return;
            }

            const merchantX = centerX - merchant.width / 2;
            const merchantY = centerY - merchant.height / 2;
            drawShip(merchant.image, merchant, centerX, centerY, merchant.worldX, 116, true, time);

            ctx.fillStyle = "#fff0bd";
            ctx.strokeStyle = "rgba(3, 20, 32, .85)";
            ctx.lineWidth = 3;
            ctx.font = "bold 11px Arial";
            ctx.textAlign = "center";
            ctx.strokeText(merchant.nombre, centerX, merchantY - 5, 150);
            ctx.fillText(merchant.nombre, centerX, merchantY - 5, 150);
            ctx.textAlign = "start";
        });

        factionShips.concat(enemyPatrols).forEach((ship) => {
            if (ship.sunk) return;

            const centerX = ship.worldX - world.cameraX;
            const centerY = ship.worldY - world.cameraY;
            if (
                centerX < -ship.width ||
                centerX > canvas.width + ship.width ||
                centerY < -ship.height ||
                centerY > canvas.height + ship.height
            ) {
                return;
            }

            const shipX = centerX - ship.width / 2;
            const shipY = centerY - 58;
            drawShip(ship.image, ship, centerX, centerY, ship.worldX, 128, false, time);

            const barWidth = 64;
            ctx.fillStyle = "rgba(24, 17, 15, .9)";
            ctx.fillRect(centerX - barWidth / 2, shipY - 19, barWidth, 5);
            ctx.fillStyle = ship.faction.hostileToPlayer || ship.isPatrol ? "#e45b4b" : "#80c989";
            ctx.fillRect(
                centerX - barWidth / 2,
                shipY - 19,
                barWidth * (ship.currentHealth / ship.maxHealth),
                5
            );
            ctx.fillStyle = "#fff0bd";
            ctx.strokeStyle = "rgba(3, 20, 32, .85)";
            ctx.lineWidth = 3;
            ctx.font = "bold 11px Arial";
            ctx.textAlign = "center";
            ctx.strokeText(ship.nombre, centerX, shipY - 5, 140);
            ctx.fillText(ship.nombre, centerX, shipY - 5, 140);
            ctx.font = "10px Arial";
            ctx.fillText(ship.factionName, centerX, centerY + 74, 150);
            ctx.textAlign = "start";
        });

        playerShips.slice(1).forEach((companion) => {
            const centerX = companion.worldX - world.cameraX;
            const centerY = companion.worldY - world.cameraY;
            if (
                centerX < -80 ||
                centerX > canvas.width + 80 ||
                centerY < -80 ||
                centerY > canvas.height + 80
            ) {
                return;
            }

            const companionY = centerY - 48;
            ctx.globalAlpha = companion.currentHealth > 0 ? 1 : .4;
            drawShip(companionShipImage, companion, centerX, centerY, companion.worldX, 96, false, time);
            ctx.globalAlpha = 1;

            const maxHealth = 100 + companion.hullLevel * 20;
            ctx.fillStyle = "rgba(24, 17, 15, .9)";
            ctx.fillRect(centerX - 30, companionY - 8, 60, 5);
            ctx.fillStyle = companion.currentHealth > 0 ? "#80c989" : "#e45b4b";
            ctx.fillRect(centerX - 30, companionY - 8, 60 * Math.max(0, companion.currentHealth) / maxHealth, 5);
            ctx.fillStyle = "#fff0bd";
            ctx.strokeStyle = "rgba(3, 20, 32, .85)";
            ctx.lineWidth = 3;
            ctx.font = "bold 10px Arial";
            ctx.textAlign = "center";
            ctx.strokeText(`Compañero ${companion.id}`, centerX, companionY - 12);
            ctx.fillText(`Compañero ${companion.id}`, centerX, companionY - 12);
            ctx.textAlign = "start";
        });

        const shipScreenX = ship.x - world.cameraX + ship.width / 2;
        const shipScreenY = ship.y - world.cameraY + ship.height / 2;
        drawEffects();
        drawShip(shipImage, ship, shipScreenX, shipScreenY, ship.x, 128, true, time);

        const cannonball = (x, y, glow) => {
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#17171b";
            ctx.beginPath();
            ctx.arc(x, y, 5.5, 0, Math.PI * 2);
            ctx.fill();
        };
        for (const bullet of bullets) {
            cannonball(bullet.x - world.cameraX + 5, bullet.y - world.cameraY + 5, "rgba(255, 214, 110, .55)");
        }
        for (const projectile of enemyProjectiles) {
            cannonball(projectile.x - world.cameraX, projectile.y - world.cameraY, "rgba(255, 70, 50, .65)");
        }
        ctx.restore();
        drawOverlay();

        drawMinimap();
    }

    function drawMinimap() {
        const scale = canvas.width < 700 ? .68 : 1;
        const size = 190 * scale;
        const margin = 12;
        const panelX = canvas.width - size - margin;
        const panelY = margin;
        const centerX = panelX + size / 2;
        const centerY = panelY + size * .5;
        const radius = size * .34;
        const shipCenterX = ship.x + ship.width / 2;
        const shipCenterY = ship.y + ship.height / 2;

        ctx.save();
        ctx.fillStyle = "rgba(10, 28, 35, .9)";
        ctx.strokeStyle = "#d3ae67";
        ctx.lineWidth = 2 * scale;
        ctx.beginPath();
        ctx.roundRect(panelX, panelY, size, size, 12 * scale);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fff0bd";
        ctx.font = `bold ${11 * scale}px Arial`;
        ctx.textAlign = "center";
        ctx.fillText(`RADAR · ${MINIMAP_RANGE.toLocaleString("es-ES")} u`, centerX, panelY + 17 * scale);

        ctx.strokeStyle = "rgba(179, 218, 204, .35)";
        ctx.lineWidth = scale;
        for (const ringScale of [.33, .66, 1]) {
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius * ringScale, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(centerX - radius, centerY);
        ctx.lineTo(centerX + radius, centerY);
        ctx.moveTo(centerX, centerY - radius);
        ctx.lineTo(centerX, centerY + radius);
        ctx.stroke();

        for (const isla of islands.concat(fillerIslands)) {
            const dx = isla.worldX - shipCenterX;
            const dy = isla.worldY - shipCenterY;
            const distance = Math.hypot(dx, dy);
            if (distance > MINIMAP_RANGE) continue;

            const markerX = centerX + (dx / MINIMAP_RANGE) * radius;
            const markerY = centerY + (dy / MINIMAP_RANGE) * radius;
            const ownerFaction = factions.find((faction) => faction.nombre === isla.dueno);
            ctx.fillStyle = isla.dueno === "Jugador"
                ? "#7df0a3"
                : ownerFaction
                    ? "#ff6559"
                    : isla.relleno
                        ? "#e4bd70"
                        : "#66d7dc";
            if (isla.relleno) {
                ctx.fillRect(markerX - 3 * scale, markerY - 3 * scale, 6 * scale, 6 * scale);
            } else {
                ctx.beginPath();
                ctx.arc(markerX, markerY, 4 * scale, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        for (const factionShip of factionShips.concat(enemyPatrols)) {
            if (factionShip.sunk) continue;
            const dx = factionShip.worldX - shipCenterX;
            const dy = factionShip.worldY - shipCenterY;
            if (Math.hypot(dx, dy) > MINIMAP_RANGE) continue;

            const markerX = centerX + (dx / MINIMAP_RANGE) * radius;
            const markerY = centerY + (dy / MINIMAP_RANGE) * radius;
            ctx.fillStyle = factionShip.faction.hostileToPlayer || factionShip.isPatrol
                ? "#ff5147"
                : "#ff9f57";
            ctx.beginPath();
            ctx.moveTo(markerX, markerY - 6 * scale);
            ctx.lineTo(markerX + 5 * scale, markerY + 4 * scale);
            ctx.lineTo(markerX - 5 * scale, markerY + 4 * scale);
            ctx.closePath();
            ctx.fill();
        }

        for (const merchant of merchantShips) {
            const dx = merchant.worldX - shipCenterX;
            const dy = merchant.worldY - shipCenterY;
            if (Math.hypot(dx, dy) > MINIMAP_RANGE) continue;

            const markerX = centerX + (dx / MINIMAP_RANGE) * radius;
            const markerY = centerY + (dy / MINIMAP_RANGE) * radius;
            ctx.fillStyle = "#ffd36f";
            ctx.beginPath();
            ctx.moveTo(markerX, markerY - 6 * scale);
            ctx.lineTo(markerX + 6 * scale, markerY);
            ctx.lineTo(markerX, markerY + 6 * scale);
            ctx.lineTo(markerX - 6 * scale, markerY);
            ctx.closePath();
            ctx.fill();
        }

        ctx.fillStyle = "#fff8e4";
        ctx.beginPath();
        ctx.arc(centerX, centerY, 4 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#17343b";
        ctx.lineWidth = 2 * scale;
        ctx.stroke();

        const legendY = panelY + size - 10 * scale;
        ctx.font = `${9 * scale}px Arial`;
        ctx.textAlign = "left";
        ctx.fillStyle = "#66d7dc";
        ctx.beginPath();
        ctx.arc(panelX + 12 * scale, legendY - 3 * scale, 3 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff0bd";
        ctx.fillText("Isla", panelX + 18 * scale, legendY);
        ctx.fillStyle = "#e4bd70";
        ctx.fillRect(panelX + 52 * scale, legendY - 6 * scale, 6 * scale, 6 * scale);
        ctx.fillStyle = "#fff0bd";
        ctx.fillText("Relleno", panelX + 62 * scale, legendY);
        ctx.fillStyle = "#ff9f57";
        ctx.beginPath();
        ctx.moveTo(panelX + 118 * scale, legendY - 8 * scale);
        ctx.lineTo(panelX + 123 * scale, legendY);
        ctx.lineTo(panelX + 113 * scale, legendY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fff0bd";
        ctx.fillText("Barco", panelX + 126 * scale, legendY);
        ctx.restore();
    }

    return { draw };
})();
