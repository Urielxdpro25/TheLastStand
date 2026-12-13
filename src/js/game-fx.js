// Efectos visuales, recompensas y ayudas de combate.
TLS.fx = (() => {
    const particles = [];
    const texts = [];
    const tracers = [];
    let shake = 0;
    let damageFlash = 0;
    let lastAmmoAt = Date.now();

    function burst(x, y, color, count, speed, size, life) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const force = Math.random() * speed;
            particles.push({
                x, y, color,
                vx: Math.cos(angle) * force,
                vy: Math.sin(angle) * force,
                size: size * (.5 + Math.random()),
                life, maxLife: life,
            });
        }
    }

    const text = (x, y, value, color) => texts.push({ x, y, value, color, life: 70 });

    function muzzle(x, y) {
        burst(x, y, "230,230,220", 12, 1.6, 5, 28);
        burst(x, y, "255,190,80", 6, 3, 3, 14);
        shake = Math.max(shake, 3);
    }

    function hit(x, y, damage) {
        burst(x, y, "255,150,50", 18, 4, 4, 30);
        burst(x, y, "90,55,30", 10, 3, 3, 40);
        text(x, y - 40, `-${damage}`, "#ffd36f");
    }

    function playerHit(x, y, damage) {
        burst(x, y, "255,110,60", 18, 4, 4, 30);
        text(x, y - 55, `-${damage}`, "#ff6b5e");
        shake = 12;
        damageFlash = 1;
    }

    function wake(x, y, speed) {
        if (Math.random() > speed / 8) return;
        particles.push({
            x: x + (Math.random() - .5) * 36, y: y + (Math.random() - .5) * 10,
            vx: 0, vy: 0, color: "215,245,250", size: 3 + Math.random() * 4, life: 50, maxLife: 50,
        });
    }

    function tracer(fromX, fromY, toX, toY) {
        tracers.push({ fromX, fromY, toX, toY, life: 18 });
    }

    function sinkReward(target) {
        const gold = Math.round(target.maxHealth / 10);
        const wood = Math.round(target.maxHealth / 40);
        oro += gold;
        madera += wood;
        balas = Math.min(100, balas + 15);
        burst(target.worldX, target.worldY, "255,130,40", 50, 5, 7, 55);
        burst(target.worldX, target.worldY, "70,70,70", 30, 2, 12, 90);
        text(target.worldX, target.worldY - 60, `+${gold} oro  +${wood} madera`, "#ffe3a3");
        shake = 10;
        TLS.ui.updateHud();
        TLS.world.saveProgress();
        TLS.ui.setStatus(`¡${target.nombre} hundido! Botín: ${gold} oro, ${wood} madera y 15 balas.`);
    }

    function nearestHostile(x, y, range) {
        let best = null;
        let bestDistance = range;
        for (const enemy of factionShips.concat(enemyPatrols)) {
            if (enemy.sunk || !(enemy.isPatrol || enemy.faction.hostileToPlayer)) continue;
            const distance = Math.hypot(enemy.worldX - x, enemy.worldY - y);
            if (distance < bestDistance) {
                best = enemy;
                bestDistance = distance;
            }
        }
        return best;
    }

    // Siguiente paso de la campaña: el mercante con el mapa o la isla ya conocida.
    function objective() {
        const next = islands.find((island) => island.dueno !== "Jugador");
        if (!next) return null;
        if (next.descubierta) return { x: next.worldX, y: next.worldY, label: next.nombre };
        const merchant = merchantShips.find((item) => item.islandId === next.id);
        return merchant ? { x: merchant.worldX, y: merchant.worldY, label: "Mapa (mercante)" } : null;
    }

    function update() {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= .94;
            p.vy *= .94;
            if (--p.life <= 0) particles.splice(i, 1);
        }
        for (let i = texts.length - 1; i >= 0; i--) {
            texts[i].y -= .6;
            if (--texts[i].life <= 0) texts.splice(i, 1);
        }
        for (let i = tracers.length - 1; i >= 0; i--) {
            if (--tracers[i].life <= 0) tracers.splice(i, 1);
        }
        shake *= .88;
        damageFlash *= .92;
        // Reserva mínima de munición para no quedarse sin poder pelear.
        if (balas < 20 && Date.now() - lastAmmoAt > 3000) {
            balas += 1;
            lastAmmoAt = Date.now();
            TLS.ui.updateHud();
        }
        enemyPatrols = enemyPatrols.filter((patrol) => !patrol.sunk);
    }

    return {
        particles, texts, tracers, muzzle, hit, playerHit, wake, tracer, sinkReward,
        nearestHostile, objective, update,
        get shake() { return shake; },
        get damageFlash() { return damageFlash; },
    };
})();
