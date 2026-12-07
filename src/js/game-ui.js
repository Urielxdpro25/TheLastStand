TLS.ui = (() => {
    function setStatus(message) {
        lastStatus = message;
        document.getElementById("game-status").textContent = message;
    }

    function updateHud() {
        document.getElementById("life-value").textContent = `${life}%`;
        document.getElementById("ammo-value").textContent = balas;
        document.getElementById("crew-value").textContent = hombres;
        document.getElementById("gold-value").textContent = oro;
        document.getElementById("wood-value").textContent = madera;
    }

    return { setStatus, updateHud };
})();
