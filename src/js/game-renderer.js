TLS.renderer = (() => {
    function draw() {
        if (oceanImage.complete) {
            ctx.drawImage(oceanImage, 0, 0, canvas.width, canvas.height);
        } else {
            const ocean = ctx.createLinearGradient(0, 0, 0, canvas.height);
            ocean.addColorStop(0, "#55bed0");
            ocean.addColorStop(.55, "#16829a");
            ocean.addColorStop(1, "#09566d");
            ctx.fillStyle = ocean;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        ctx.fillStyle = "rgba(255,255,255,.05)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        islands.concat(fillerIslands).forEach((isla) => {
            const centerX = isla.worldX - world.cameraX;
            const centerY = isla.worldY - world.cameraY;
            isla.x = centerX - isla.width / 2;
            isla.y = centerY - isla.height / 2;

            if (
                centerX < -isla.width ||
                centerX > canvas.width + isla.width ||
                centerY < -isla.height ||
                centerY > canvas.height + isla.height
            ) {
                return;
            }
            const conquered = isla.dueno === "Jugador";
            const islandFaction = factions.find((faction) => faction.nombre === isla.dueno);

            if (nearestIsland === isla) {
                ctx.beginPath();
                ctx.arc(centerX, centerY, isla.width * .58, 0, Math.PI * 2);
                ctx.strokeStyle = "#ffe3a3";
                ctx.lineWidth = 3;
                ctx.setLineDash([8, 6]);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            if (isla.image.complete) {
                ctx.drawImage(isla.image, isla.x, isla.y, isla.width, isla.height);
            } else {
                ctx.beginPath();
                ctx.ellipse(centerX, centerY, isla.width * .48, isla.height * .38, -.1, 0, Math.PI * 2);
                ctx.fillStyle = conquered ? "#b58a45" : "#d6bd72";
                ctx.fill();
            }

            const labelY = isla.y + isla.height + 18;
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
            if (merchant.image.complete && merchant.image.naturalWidth > 0) {
                ctx.drawImage(merchant.image, merchantX, merchantY, merchant.width, merchant.height);
            } else {
                ctx.fillStyle = "#d3ae67";
                ctx.beginPath();
                ctx.moveTo(centerX, merchantY);
                ctx.lineTo(merchantX + merchant.width, centerY + merchant.height * .35);
                ctx.lineTo(centerX, merchantY + merchant.height);
                ctx.lineTo(merchantX, centerY + merchant.height * .35);
                ctx.closePath();
                ctx.fill();
            }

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
            const shipY = centerY - ship.height / 2;
            if (ship.image.complete && ship.image.naturalWidth > 0) {
                ctx.drawImage(ship.image, shipX, shipY, ship.width, ship.height);
            } else {
                ctx.fillStyle = ship.faction.hostileToPlayer || ship.isPatrol ? "#9b2828" : "#d1b16e";
                ctx.beginPath();
                ctx.moveTo(centerX, shipY);
                ctx.lineTo(shipX + ship.width, centerY + ship.height * .35);
                ctx.lineTo(centerX, shipY + ship.height);
                ctx.lineTo(shipX, centerY + ship.height * .35);
                ctx.closePath();
                ctx.fill();
            }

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
            ctx.fillText(ship.factionName, centerX, shipY + ship.height + 12, 150);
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

            const companionWidth = 76;
            const companionHeight = 76;
            const companionX = centerX - companionWidth / 2;
            const companionY = centerY - companionHeight / 2;
            if (companion.currentHealth > 0 && companionShipImage.complete && companionShipImage.naturalWidth > 0) {
                ctx.drawImage(companionShipImage, companionX, companionY, companionWidth, companionHeight);
            } else {
                ctx.fillStyle = companion.currentHealth > 0 ? "#d1b16e" : "#6b7375";
                ctx.beginPath();
                ctx.moveTo(centerX, companionY);
                ctx.lineTo(companionX + companionWidth, centerY + companionHeight * .35);
                ctx.lineTo(centerX, companionY + companionHeight);
                ctx.lineTo(companionX, centerY + companionHeight * .35);
                ctx.closePath();
                ctx.fill();
            }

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

        const shipScreenX = ship.x - world.cameraX;
        const shipScreenY = ship.y - world.cameraY;

        if (shipImage.complete) {
            ctx.drawImage(shipImage, shipScreenX, shipScreenY, ship.width, ship.height);
        } else {
            ctx.fillStyle = "white";
            ctx.fillRect(shipScreenX, shipScreenY, ship.width, ship.height);
        }

        ctx.fillStyle = "red";
        for (const bullet of bullets) {
            ctx.beginPath();
            ctx.arc(
                bullet.x - world.cameraX + bullet.size / 2,
                bullet.y - world.cameraY + bullet.size / 2,
                bullet.size / 2,
                0,
                Math.PI * 2
            );
            ctx.fill();
        }

        ctx.fillStyle = "#ff715d";
        for (const projectile of enemyProjectiles) {
            ctx.beginPath();
            ctx.arc(
                projectile.x - world.cameraX,
                projectile.y - world.cameraY,
                projectile.size / 2,
                0,
                Math.PI * 2
            );
            ctx.fill();
        }

        drawMinimap();
    }

    function drawMinimap() {
        const scale = canvas.width / Math.max(1, canvas.clientWidth);
        const size = 190 * scale;
        const margin = 12 * scale;
        const visibleWidth = Math.min(
            canvas.width,
            canvas.width * canvas.parentElement.clientWidth / Math.max(1, canvas.clientWidth)
        );
        const panelX = visibleWidth - size - margin;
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
