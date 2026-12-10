TLS.controls = (() => {
    function initialize() {
        document.getElementById("shoot-button").addEventListener("click", TLS.player.shootBullet);
        document.getElementById("conquer-button").addEventListener("click", TLS.player.conquerNearestIsland);
        document.getElementById("garrison-button").addEventListener("click", TLS.player.leaveMenOnIsland);
        document.getElementById("cannon-button").addEventListener("click", TLS.player.buildIslandCannon);
        document.getElementById("guard-island-button").addEventListener("click", TLS.player.assignCompanionToIsland);
        document.getElementById("follow-player-button").addEventListener("click", TLS.player.recallCompanion);
        document.getElementById("controls-toggle").addEventListener("click", (event) => {
            const button = event.currentTarget;
            const panel = document.getElementById("game-controls");
            const isOpen = panel.classList.toggle("is-open");
            button.setAttribute("aria-expanded", String(isOpen));
            button.textContent = isOpen ? "✕ Cerrar controles" : "☰ Controles";
        });
        document.getElementById("islands-toggle").addEventListener("click", () => {
            const panel = document.getElementById("owned-islands-panel");
            const isExpanded = panel.hidden;
            panel.hidden = !isExpanded;
            document.getElementById("islands-toggle").setAttribute("aria-expanded", String(isExpanded));
        });
        document.getElementById("maps-toggle").addEventListener("click", () => {
            const panel = document.getElementById("owned-maps-panel");
            const isExpanded = panel.hidden;
            panel.hidden = !isExpanded;
            document.getElementById("maps-toggle").setAttribute("aria-expanded", String(isExpanded));
        });

        window.addEventListener("keydown", (event) => {
            const key = event.key;

            if (key in moveKeys) {
                moveKeys[key] = true;
            }

            switch (key.toLowerCase()) {
                case "w":
                    shootDirection.x = 0;
                    shootDirection.y = -1;
                    break;
                case "a":
                    shootDirection.x = -1;
                    shootDirection.y = 0;
                    break;
                case "s":
                    shootDirection.x = 0;
                    shootDirection.y = 1;
                    break;
                case "d":
                    shootDirection.x = 1;
                    shootDirection.y = 0;
                    break;
                case "t":
                    TLS.player.shootBullet();
                    break;
                case "e":
                    TLS.player.conquerNearestIsland();
                    break;
                case "g":
                    TLS.player.leaveMenOnIsland();
                    break;
                case "c":
                    TLS.player.buildIslandCannon();
                    break;
            }
        });

        window.addEventListener("keyup", (event) => {
            if (event.key in moveKeys) {
                moveKeys[event.key] = false;
            }
        });
    }

    return { initialize };
})();
