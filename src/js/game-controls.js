TLS.controls = (() => {
    function initialize() {
        document.getElementById("shoot-button").addEventListener("click", () => TLS.player.shootBullet());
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

        // WASD y flechas mueven el barco (por posición física, sirve con cualquier teclado).
        const keyMap = {
            ArrowUp: "ArrowUp", ArrowDown: "ArrowDown", ArrowLeft: "ArrowLeft", ArrowRight: "ArrowRight",
            KeyW: "ArrowUp", KeyS: "ArrowDown", KeyA: "ArrowLeft", KeyD: "ArrowRight",
        };
        const isTyping = (target) => target.matches?.("input, select, textarea");
        let firing = false;

        window.addEventListener("keydown", (event) => {
            if (isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
            if (keyMap[event.code]) {
                moveKeys[keyMap[event.code]] = true;
                event.preventDefault();
            }
            if (event.code === "Space" || event.code === "KeyT") {
                firing = true;
                event.preventDefault();
            }
            if (event.repeat) return;
            if (event.code === "KeyE") TLS.player.conquerNearestIsland();
            if (event.code === "KeyG") TLS.player.leaveMenOnIsland();
            if (event.code === "KeyC") TLS.player.buildIslandCannon();
        });
        window.addEventListener("keyup", (event) => {
            if (keyMap[event.code]) moveKeys[keyMap[event.code]] = false;
            if (event.code === "Space" || event.code === "KeyT") firing = false;
        });
        window.addEventListener("blur", () => {
            Object.keys(moveKeys).forEach((key) => { moveKeys[key] = false; });
            firing = false;
        });
        window.setInterval(() => { if (firing) TLS.player.shootBullet(); }, 100);

        // Clic o toque en el mar: disparar hacia ese punto.
        canvas.addEventListener("pointerdown", (event) => {
            const box = canvas.getBoundingClientRect();
            TLS.player.shootBullet({
                x: event.clientX - box.left + world.cameraX,
                y: event.clientY - box.top + world.cameraY,
            });
        });

        const base = document.getElementById("joystick");
        const knob = base.firstElementChild;
        let pointerId = null;
        const moveStick = (event) => {
            if (event.pointerId !== pointerId) return;
            const box = base.getBoundingClientRect();
            const radius = box.width / 2;
            let x = (event.clientX - box.left - radius) / radius;
            let y = (event.clientY - box.top - radius) / radius;
            const length = Math.hypot(x, y);
            if (length > 1) { x /= length; y /= length; }
            stick.x = x;
            stick.y = y;
            knob.style.transform = `translate(${x * radius * .6}px, ${y * radius * .6}px)`;
        };
        const releaseStick = (event) => {
            if (event.pointerId !== pointerId) return;
            pointerId = null;
            stick.x = stick.y = 0;
            knob.style.transform = "";
        };
        base.addEventListener("pointerdown", (event) => {
            pointerId = event.pointerId;
            base.setPointerCapture(pointerId);
            moveStick(event);
        });
        base.addEventListener("pointermove", moveStick);
        base.addEventListener("pointerup", releaseStick);
        base.addEventListener("pointercancel", releaseStick);
    }

    return { initialize };
})();
