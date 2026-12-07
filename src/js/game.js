TLS.game = (() => {
    function resizeCanvas() {
        canvas.width = Math.max(700, window.innerWidth);
        const topbarHeight = window.innerWidth <= 600 ? 160 : 82;
        canvas.height = Math.max(460, window.innerHeight - topbarHeight);
    }

    function gameLoop() {
        TLS.player.update();
        TLS.renderer.draw();
        requestAnimationFrame(gameLoop);
    }

    function initialize() {
        resizeCanvas();
        window.addEventListener("resize", resizeCanvas);
        TLS.controls.initialize();
        window.setInterval(TLS.player.produceFillerResources, 1000);
        TLS.world.loadIslands();
        requestAnimationFrame(gameLoop);
    }

    return { initialize };
})();

TLS.game.initialize();