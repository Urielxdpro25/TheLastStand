TLS.game = (() => {
    function resizeCanvas() {
        canvas.width = Math.max(1, canvas.clientWidth);
        canvas.height = Math.max(1, canvas.clientHeight);
    }

    // Paso fijo de 60 por segundo: el juego va igual de rápido en cualquier pantalla.
    const STEP_MS = 1000 / 60;
    let previousTime = null;
    let pending = 0;

    function gameLoop(time) {
        pending += Math.min(100, previousTime === null ? STEP_MS : time - previousTime);
        previousTime = time;
        while (pending >= STEP_MS - 1) {
            TLS.player.update();
            TLS.fx.update();
            pending -= STEP_MS;
        }
        TLS.renderer.draw();
        requestAnimationFrame(gameLoop);
    }

    async function initialize() {
        resizeCanvas();
        new ResizeObserver(resizeCanvas).observe(canvas);
        try {
            await TLS.storage.initialize();
        } catch (error) {
            console.error(error);
            TLS.ui.setStatus("No se pudo iniciar el almacenamiento del juego.");
            return;
        }
        TLS.controls.initialize();
        window.setInterval(TLS.player.produceFillerResources, 1000);
        await TLS.world.loadIslands();
        requestAnimationFrame(gameLoop);
    }

    return { initialize };
})();

TLS.game.initialize();