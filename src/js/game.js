TLS.game = (() => {
    function resizeCanvas() {
        canvas.width = Math.max(700, window.innerWidth);
        const topbarHeight = window.innerWidth <= 600 ? 180 : 112;
        canvas.height = Math.max(460, window.innerHeight - topbarHeight);
    }

    function gameLoop() {
        TLS.player.update();
        TLS.renderer.draw();
        requestAnimationFrame(gameLoop);
    }

    async function initialize() {
        resizeCanvas();
        window.addEventListener("resize", resizeCanvas);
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