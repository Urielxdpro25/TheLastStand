const mostrarIslas = (islasCreadas) => {

    let contenedor = document.querySelector("#contenedorIslas");

    islasCreadas.forEach((isla) => {

        let tarjeta = document.createElement("div");

        tarjeta.innerHTML = `
            <img src="${isla.imagen}" alt="${isla.nombre}">

            <h2>${isla.nombre}</h2>

            <p>Dueño: ${isla.dueno ?? "Sin dueño"}</p>
            <p>Tamaño: ${isla.tamano}</p>
            <p>Nivel: ${isla.nivel}</p>
            <p>Tripulación: ${isla.tripulacion}</p>
        `;

        contenedor.appendChild(tarjeta);
    });
};