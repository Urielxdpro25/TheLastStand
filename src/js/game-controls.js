TLS.controls = (() => {
    function initialize() {
        document.getElementById("shoot-button").addEventListener("click", TLS.player.shootBullet);
        document.getElementById("conquer-button").addEventListener("click", TLS.player.conquerNearestIsland);
        document.getElementById("garrison-button").addEventListener("click", TLS.player.leaveMenOnIsland);
        document.getElementById("cannon-button").addEventListener("click", TLS.player.buildIslandCannon);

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
