TLS.ui = (() => {
    function setStatus(message) {
        lastStatus = message;
        document.getElementById("game-status").textContent = message;
    }

    function updateHud() {
        document.getElementById("life-value").textContent = `${life}%`;
        document.getElementById("life-bar").style.width = `${life}%`;
        document.getElementById("ammo-value").textContent = balas;
        document.getElementById("crew-value").textContent =
            `${hombres}/${playerShips.length * MAX_CREW_PER_SHIP}`;
        document.getElementById("gold-value").textContent = oro;
        document.getElementById("wood-value").textContent = madera;
        document.getElementById("iron-value").textContent = hierro;
    }

    function updateOwnedIslands() {
        const ownedIslands = islands.concat(fillerIslands).filter((island) => island.dueno === "Jugador");
        const list = document.getElementById("owned-islands-list");
        const shipSelect = document.getElementById("guard-ship-select");
        const islandSelect = document.getElementById("guard-island-select");
        const previousShipId = shipSelect.value;
        const previousIslandId = islandSelect.value;
        list.replaceChildren();

        if (ownedIslands.length === 0) {
            const item = document.createElement("li");
            item.textContent = "Todavía no has conquistado ninguna isla.";
            list.append(item);
        } else {
            ownedIslands.forEach((island) => {
                const item = document.createElement("li");
                const cannonCount = island.guarnicion?.canones || 0;
                const guards = playerShips
                    .filter((ship) => ship.guardIslandId === island.id)
                    .map((ship) => `Barco ${ship.id}`)
                    .join(", ");
                item.textContent = `${island.nombre} · ${cannonCount > 0 ? `${cannonCount} cañón(es)` : "sin cañones"}${guards ? ` · Protegida por ${guards}` : ""}`;
                list.append(item);
            });
        }

        shipSelect.replaceChildren();
        const companions = playerShips.slice(1);
        companions.forEach((ship) => {
            const option = document.createElement("option");
            option.value = String(ship.id);
            option.textContent = `Barco ${ship.id}${ship.guardIslandId ? " (en guardia)" : " (escolta)"}`;
            shipSelect.append(option);
        });
        shipSelect.disabled = companions.length === 0;
        if (companions.some((ship) => String(ship.id) === previousShipId)) shipSelect.value = previousShipId;

        islandSelect.replaceChildren();
        ownedIslands.forEach((island) => {
            const option = document.createElement("option");
            option.value = String(island.id);
            option.textContent = island.nombre;
            islandSelect.append(option);
        });
        islandSelect.disabled = ownedIslands.length === 0;
        if (ownedIslands.some((island) => String(island.id) === previousIslandId)) islandSelect.value = previousIslandId;
        document.getElementById("guard-island-button").disabled =
            companions.length === 0 || ownedIslands.length === 0;
        document.getElementById("follow-player-button").disabled = companions.length === 0;
    }

    function updateMaps() {
        const list = document.getElementById("owned-maps-list");
        const maps = islands.filter((island) => ownedMapIds[island.id] === true);
        list.replaceChildren();

        if (maps.length === 0) {
            const item = document.createElement("li");
            item.textContent = "Aún no tienes mapas. Busca un barco mercante.";
            list.append(item);
        } else {
            maps.forEach((island) => {
                const item = document.createElement("li");
                item.textContent = `${island.nombre} · X ${Math.round(island.worldX)}, Y ${Math.round(island.worldY)}`;
                list.append(item);
            });
        }

        document.getElementById("maps-toggle").textContent =
            `Mapas (${maps.length}/${islands.length})`;
    }

    return { setStatus, updateHud, updateOwnedIslands, updateMaps };
})();
