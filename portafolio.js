const claveIdioma = "portafolio-idioma";
const documento = document.documentElement;

documento.classList.add("mostrar-bienvenida");

function idiomaActual() {
    const idiomaGuardado = history.state?.idioma;
    if (idiomaGuardado === "es" || idiomaGuardado === "en") {
        return idiomaGuardado;
    }

    const idiomaUrl = new URLSearchParams(location.search).get("lang");
    if (idiomaUrl === "es" || idiomaUrl === "en") {
        return idiomaUrl;
    }

    try {
        return localStorage.getItem(claveIdioma) === "en" ? "en" : "es";
    } catch {
        return "es";
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const textos = [...document.querySelectorAll("[data-en]")].map(elemento => ({
        elemento,
        original: elemento.textContent,
    }));
    const atributos = [
        ["aria-label", "data-label-en"],
        ["placeholder", "data-placeholder-en"],
        ["alt", "data-alt-en"],
    ].flatMap(([atributo, traduccion]) =>
        [...document.querySelectorAll("[" + traduccion + "]")].map(elemento => ({
            elemento,
            atributo,
            original: elemento.getAttribute(atributo),
            ingles: elemento.getAttribute(traduccion),
        }))
    );
    const enlaces = [...document.querySelectorAll('nav a[href], .btn-volver[href], .inicio-proyectos[href], .pie-marca[href]')].map(enlace => ({
        enlace,
        original: enlace.getAttribute("href"),
    }));
    const selector = document.querySelector(".selector-idioma");
    const botones = [...selector.querySelectorAll("[data-idioma]")];

    function aplicarIdioma(idioma) {
        documento.lang = idioma;
        for (const { elemento, original } of textos) {
            elemento.textContent = idioma === "en" ? elemento.dataset.en : original;
        }
        for (const { elemento, atributo, original, ingles } of atributos) {
            elemento.setAttribute(atributo, idioma === "en" ? ingles : original);
        }
        for (const { enlace, original } of enlaces) {
            enlace.setAttribute("href", original + "?lang=" + idioma);
        }
        for (const boton of botones) {
            boton.setAttribute("aria-pressed", String(boton.dataset.idioma === idioma));
        }
    }

    for (const boton of botones) {
        boton.addEventListener("click", () => {
            const idioma = boton.dataset.idioma;
            const url = new URL(location.href);
            url.searchParams.set("lang", idioma);
            const estado = { ...history.state, idioma };
            try {
                history.replaceState(estado, "", url);
            } catch {
                // Algunos navegadores restringen cambios de URL en archivos locales.
                history.replaceState(estado, "");
            }

            try {
                localStorage.setItem(claveIdioma, idioma);
            } catch {
                // La preferencia sigue disponible en la URL.
            }

            aplicarIdioma(idioma);
        });
    }

    aplicarIdioma(idiomaActual());
    selector.hidden = false;

    window.addEventListener("pageshow", evento => {
        if (!evento.persisted) {
            return;
        }

        aplicarIdioma(idiomaActual());
        documento.classList.remove("mostrar-bienvenida");
        // Actualiza el diseño antes de volver a aplicar la animación.
        void documento.offsetWidth;
        documento.classList.add("mostrar-bienvenida");
    });
});

document.addEventListener("DOMContentLoaded", () => {
    const formulario = document.querySelector("#formulario-contacto[action]");
    if (!formulario) {
        return;
    }

    const boton = formulario.querySelector('button[type="submit"]');
    const mensajes = formulario.querySelectorAll("[data-estado]");

    function mostrarEstado(estado) {
        for (const mensaje of mensajes) {
            mensaje.hidden = mensaje.dataset.estado !== estado;
        }
    }

    formulario.addEventListener("submit", async evento => {
        evento.preventDefault();
        if (boton.disabled) {
            return;
        }

        boton.disabled = true;
        mostrarEstado("enviando");

        try {
            const respuesta = await fetch(formulario.action, {
                method: "POST",
                body: new FormData(formulario),
                headers: { Accept: "application/json" },
            });

            if (!respuesta.ok) {
                mostrarEstado("error");
                return;
            }

            formulario.reset();
            mostrarEstado("enviado");
        } catch {
            mostrarEstado("error");
        } finally {
            boton.disabled = false;
        }
    });
});

document.addEventListener("DOMContentLoaded", () => {
    const audio = document.querySelector("#musica-fondo");
    const boton = document.querySelector('button[aria-controls="musica-fondo"]');
    const reproducir = boton.querySelector('[data-musica="reproducir"]');
    const pausar = boton.querySelector('[data-musica="pausar"]');
    const volumen = document.querySelector(".musica-volumen");
    const deslizador = volumen.querySelector("input");
    const porcentaje = volumen.querySelector("output");
    const clave = "portafolio-musica";
    const volumenInicial = Number(deslizador.defaultValue);
    let mezcla;

    function leerEstado() {
        try {
            const estadoGuardado = JSON.parse(sessionStorage.getItem(clave));
            if (estadoGuardado) {
                const volumenGuardado = estadoGuardado.volumen;
                return {
                    ...estadoGuardado,
                    volumen: Number.isFinite(volumenGuardado)
                        ? Math.max(0, Math.min(100, volumenGuardado))
                        : volumenInicial,
                };
            }
        } catch {
            // El audio puede seguir usándose cuando el almacenamiento está bloqueado.
        }
        return { activa: true, tiempo: 0, volumen: volumenInicial };
    }

    let estado = leerEstado();

    function guardarEstado() {
        if (audio.readyState >= 1) {
            estado.tiempo = audio.currentTime;
        }

        try {
            sessionStorage.setItem(clave, JSON.stringify(estado));
        } catch {
            // El control sigue funcionando en esta página.
        }
    }

    function actualizarControl() {
        const suena = !audio.paused;
        reproducir.hidden = suena;
        pausar.hidden = !suena;
        documento.classList.toggle("musica-activa", suena);
    }

    function aplicarVolumen() {
        const nivel = estado.volumen / 100;
        audio.muted = nivel === 0;
        audio.volume = nivel;

        // En navegadores donde el elemento ignora volume, usa la ganancia de Web Audio.
        if (!mezcla && nivel > 0 && audio.volume !== nivel && window.AudioContext) {
            const contexto = new AudioContext();
            const ganancia = contexto.createGain();
            contexto.createMediaElementSource(audio).connect(ganancia).connect(contexto.destination);
            mezcla = { contexto, ganancia };
        }
        if (mezcla) {
            mezcla.ganancia.gain.value = nivel;
        }

        deslizador.value = estado.volumen;
        porcentaje.value = estado.volumen + "%";
        deslizador.setAttribute("aria-valuetext", porcentaje.value);
    }

    function solicitarReproduccion() {
        if (mezcla?.contexto.state === "suspended") {
            mezcla.contexto.resume().catch(actualizarControl);
        }
        audio.play().catch(actualizarControl);
    }

    function restaurarMusica() {
        aplicarVolumen();
        audio.currentTime = estado.tiempo;
        if (estado.activa) {
            solicitarReproduccion();
        } else {
            audio.pause();
        }
        actualizarControl();
    }

    boton.hidden = false;
    volumen.hidden = false;
    audio.addEventListener("play", actualizarControl);
    audio.addEventListener("pause", actualizarControl);
    audio.addEventListener("error", actualizarControl);

    boton.addEventListener("click", () => {
        estado.activa = audio.paused;
        if (estado.activa) {
            solicitarReproduccion();
        } else {
            audio.pause();
        }
        guardarEstado();
    });

    deslizador.addEventListener("input", () => {
        estado.volumen = deslizador.valueAsNumber;
        aplicarVolumen();
        guardarEstado();
    });

    volumen.addEventListener("keydown", evento => {
        if (evento.key === "Escape" && volumen.open) {
            volumen.open = false;
            volumen.querySelector("summary").focus();
        }
    });

    document.addEventListener("click", evento => {
        if (volumen.open && !volumen.contains(evento.target)) {
            volumen.open = false;
        }

        const necesitaIniciar = audio.paused || mezcla?.contexto.state === "suspended";
        if (evento.isTrusted && estado.activa && necesitaIniciar && !boton.contains(evento.target)) {
            solicitarReproduccion();
        }
    });

    window.addEventListener("pagehide", () => {
        guardarEstado();
        audio.pause();
    });

    window.addEventListener("pageshow", evento => {
        if (evento.persisted) {
            estado = leerEstado();
            restaurarMusica();
        }
    });

    restaurarMusica();
});


document.addEventListener("DOMContentLoaded", () => {
    const preferencia = matchMedia("(any-pointer: fine) and (prefers-reduced-motion: no-preference)");
    const lienzo = document.createElement("canvas");
    const dibujo = lienzo.getContext("2d");
    if (!dibujo) {
        return;
    }

    lienzo.className = "rastro-cursor";
    lienzo.setAttribute("aria-hidden", "true");
    lienzo.hidden = true;
    document.body.append(lienzo);

    const vida = 440;
    const puntos = [];
    let fotograma = 0;
    let ultimoDestello = -Infinity;

    function limpiar() {
        cancelAnimationFrame(fotograma);
        fotograma = 0;
        puntos.length = 0;
        dibujo.clearRect(0, 0, innerWidth, innerHeight);
    }

    function prepararLienzo() {
        limpiar();
        lienzo.hidden = !preferencia.matches;
        if (lienzo.hidden) {
            return;
        }

        const escala = Math.min(devicePixelRatio, 2);
        lienzo.width = Math.round(innerWidth * escala);
        lienzo.height = Math.round(innerHeight * escala);
        dibujo.setTransform(escala, 0, 0, escala, 0, 0);
        dibujo.lineCap = "round";
        dibujo.lineJoin = "round";
    }

    function dibujar(ahora) {
        dibujo.clearRect(0, 0, innerWidth, innerHeight);
        while (puntos.length && ahora - puntos[0].tiempo >= vida) {
            puntos.shift();
        }

        for (let i = 1; i < puntos.length; i += 1) {
            const anterior = puntos[i - 1];
            const punto = puntos[i];
            const siguiente = puntos[i + 1] ?? punto;
            const intensidad = 1 - Math.max(0, (ahora - punto.tiempo) / vida);

            dibujo.beginPath();
            dibujo.moveTo((anterior.x + punto.x) / 2, (anterior.y + punto.y) / 2);
            dibujo.quadraticCurveTo(punto.x, punto.y, (punto.x + siguiente.x) / 2, (punto.y + siguiente.y) / 2);
            dibujo.lineWidth = 3 + 11 * intensidad;
            dibujo.strokeStyle = "rgba(177, 138, 255, " + intensidad * 0.34 + ")";
            dibujo.stroke();
            dibujo.lineWidth = 0.8 + 2.8 * intensidad;
            dibujo.strokeStyle = "rgba(155, 227, 253, " + intensidad * 0.88 + ")";
            dibujo.stroke();
        }

        for (const punto of puntos) {
            if (!punto.destello) {
                continue;
            }

            const transcurrido = Math.max(0, (ahora - punto.tiempo) / vida);
            const intensidad = 1 - transcurrido;
            const x = punto.x + punto.destello.x * transcurrido;
            const y = punto.y + punto.destello.y * transcurrido;
            const radio = 1 + 2.5 * intensidad;

            dibujo.beginPath();
            dibujo.moveTo(x - radio, y);
            dibujo.lineTo(x + radio, y);
            dibujo.moveTo(x, y - radio);
            dibujo.lineTo(x, y + radio);
            dibujo.lineWidth = 1;
            dibujo.strokeStyle = "rgba(220, 192, 255, " + intensidad + ")";
            dibujo.stroke();
        }

        fotograma = puntos.length ? requestAnimationFrame(dibujar) : 0;
    }

    window.addEventListener("pointermove", evento => {
        if (!preferencia.matches || evento.pointerType !== "mouse") {
            return;
        }

        const { clientX: x, clientY: y } = evento;
        const tiempo = performance.now();
        const anterior = puntos.at(-1);
        if (anterior && Math.hypot(x - anterior.x, y - anterior.y) < 4) {
            return;
        }

        const punto = { x, y, tiempo };
        if (tiempo - ultimoDestello >= 28) {
            punto.destello = { x: (Math.random() - 0.5) * 46, y: (Math.random() - 0.5) * 46 };
            ultimoDestello = tiempo;
        }
        if (puntos.length >= 42) {
            puntos.shift();
        }
        puntos.push(punto);
        if (!fotograma) {
            fotograma = requestAnimationFrame(dibujar);
        }
    }, { passive: true });

    preferencia.addEventListener("change", prepararLienzo);
    window.addEventListener("resize", prepararLienzo, { passive: true });
    window.addEventListener("blur", limpiar);
    prepararLienzo();
});
