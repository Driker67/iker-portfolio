// Elementos principales de la pagina
const cuestionario = document.getElementById("cuestionario");
const aplicacion = document.getElementById("aplicacion");
const mensajeCatalogo = document.getElementById("mensajeCatalogo");

let gustos = JSON.parse(localStorage.getItem("gustosCine")) || null;
let favoritos = JSON.parse(localStorage.getItem("favoritosCine")) || [];
let vozActivada = true;


// Mostrar la fecha
const hoy = new Date();
document.getElementById("fecha").textContent =
    hoy.toLocaleDateString("es-ES", { day: "numeric", month: "short" });

document.getElementById("fechaGrande").textContent =
    hoy.toLocaleDateString("es-ES", { day: "numeric", month: "long" });


// Cambiar entre las secciones de la aplicacion
function cambiarVista(nombre) {
    const secciones = document.querySelectorAll(".page-section");

    for (let i = 0; i < secciones.length; i++) {
        secciones[i].classList.add("hidden");
    }

    document.getElementById(nombre + "-view").classList.remove("hidden");

    const botones = document.querySelectorAll(".nav-item");

    for (let i = 0; i < botones.length; i++) {
        botones[i].classList.remove("selected");

        if (botones[i].dataset.view == nombre) {
            botones[i].classList.add("selected");
        }
    }

    if (nombre == "catalogo") {
        mostrarCatalogo(peliculas);
    }

    if (nombre == "favoritos") {
        mostrarFavoritos();
    }

    if (nombre == "gustos") {
        cargarGustosEnFormulario();
    }
}


// Leer los generos marcados en un formulario
function leerGeneros(nombreFormulario) {
    const marcados = document.querySelectorAll(
        'input[name="' + nombreFormulario + '"]:checked'
    );

    let lista = [];

    for (let i = 0; i < marcados.length; i++) {
        lista.push(marcados[i].value);
    }

    return lista;
}


// Guardar las respuestas del cuestionario
function guardarGustos(evento) {
    evento.preventDefault();

    const generos = leerGeneros("generos");
    const nota = Number(document.getElementById("notaMinima").value);
    const epoca = document.getElementById("epoca").value;
    const error = document.getElementById("errorGustos");

    if (generos.length == 0) {
        error.textContent = "Selecciona al menos un genero para continuar.";
        return;
    }

    gustos = {
        generos: generos,
        nota: nota,
        epoca: epoca
    };

    localStorage.setItem("gustosCine", JSON.stringify(gustos));

    cuestionario.classList.add("hidden");
    aplicacion.classList.remove("hidden");
    document.body.classList.remove("setup-mode");

    actualizarPerfil();
    mostrarRecomendaciones();
}


// Calcular una puntuacion sencilla para cada pelicula
function calcularPuntuacion(pelicula) {
    let puntos = 0;

    if (gustos.generos.includes(pelicula.genero)) {
        puntos = puntos + 3;
    }

    if (pelicula.nota >= gustos.nota) {
        puntos = puntos + 2;
    }

    if (gustos.epoca == "recientes" && pelicula.anio >= 2010) {
        puntos = puntos + 1;
    }

    if (gustos.epoca == "clasicas" && pelicula.anio < 2010) {
        puntos = puntos + 1;
    }

    return puntos;
}


// Crear la lista de recomendaciones
function mostrarRecomendaciones() {
    let recomendadas = [];

    for (let i = 0; i < peliculas.length; i++) {
        let pelicula = peliculas[i];
        let puntos = calcularPuntuacion(pelicula);

        if (puntos > 0) {
            recomendadas.push({
                pelicula: pelicula,
                puntos: puntos
            });
        }
    }

    recomendadas.sort(function (a, b) {
        return b.puntos - a.puntos;
    });

    let lista = [];

    for (let i = 0; i < recomendadas.length && i < 4; i++) {
        lista.push(recomendadas[i].pelicula);
    }

    mostrarPeliculas(lista, "recomendaciones");
}


// Mostrar las peliculas en pantalla
function mostrarPeliculas(lista, idContenedor) {
    const contenedor = document.getElementById(idContenedor);
    contenedor.innerHTML = "";

    if (lista.length == 0) {
        contenedor.textContent = "No hay peliculas para mostrar.";
        return;
    }

    for (let i = 0; i < lista.length; i++) {
        const pelicula = lista[i];

        const tarjeta = document.createElement("article");
        tarjeta.className = "movie-card";

        const titulo = document.createElement("h3");
        titulo.textContent = pelicula.titulo;

        const datos = document.createElement("p");
        datos.textContent = pelicula.genero + " · " +
            pelicula.anio + " · Nota: " + pelicula.nota;

        const descripcion = document.createElement("p");
        descripcion.textContent = pelicula.descripcion;

        const motivo = document.createElement("span");
        motivo.className = "movie-note";
        motivo.textContent = "Coincide con tus gustos";

        const boton = document.createElement("button");
        boton.className = "soft-button";
        boton.textContent = favoritos.includes(pelicula.id)
            ? "Quitar de favoritos"
            : "Añadir a favoritos";

        boton.addEventListener("click", function () {
            cambiarFavorito(pelicula.id);
        });

        tarjeta.appendChild(titulo);
        tarjeta.appendChild(datos);
        tarjeta.appendChild(descripcion);
        tarjeta.appendChild(motivo);
        tarjeta.appendChild(boton);

        contenedor.appendChild(tarjeta);
    }
}


// Buscar peliculas por titulo y genero
function buscarPeliculas() {
    const texto = document.getElementById("buscarTexto").value.toLowerCase();
    const genero = document.getElementById("filtroGenero").value;
    let resultado = [];

    for (let i = 0; i < peliculas.length; i++) {
        const pelicula = peliculas[i];
        const coincideTitulo = pelicula.titulo.toLowerCase().includes(texto);
        const coincideGenero = genero == "" || pelicula.genero == genero;

        if (coincideTitulo && coincideGenero) {
            resultado.push(pelicula);
        }
    }

    mostrarCatalogo(resultado);
}


// Mostrar el catalogo
function mostrarCatalogo(lista) {
    mostrarPeliculas(lista, "listaPeliculas");
}


// Añadir o quitar una pelicula de favoritos
function cambiarFavorito(id) {
    if (favoritos.includes(id)) {
        favoritos = favoritos.filter(function (numero) {
            return numero != id;
        });
    } else {
        favoritos.push(id);
    }

    localStorage.setItem("favoritosCine", JSON.stringify(favoritos));

    // Actualizamos la pantalla que este abierta
    if (!document.getElementById("favoritos-view").classList.contains("hidden")) {
        mostrarFavoritos();
    } else if (!document.getElementById("catalogo-view").classList.contains("hidden")) {
        buscarPeliculas();
    } else {
        mostrarRecomendaciones();
    }
}


// Mostrar solamente los favoritos
function mostrarFavoritos() {
    let lista = [];

    for (let i = 0; i < peliculas.length; i++) {
        if (favoritos.includes(peliculas[i].id)) {
            lista.push(peliculas[i]);
        }
    }

    mostrarPeliculas(lista, "listaFavoritos");
}


// Actualizar el resumen de gustos
function actualizarPerfil() {
    document.getElementById("numeroGeneros").textContent = gustos.generos.length;
    document.getElementById("resumenGustos").textContent =
        "Tus generos favoritos: " + gustos.generos.join(", ") + ".";
}


// Poner las respuestas guardadas en el formulario de edicion
function cargarGustosEnFormulario() {
    const casillas = document.querySelectorAll('input[name="generosEditar"]');

    for (let i = 0; i < casillas.length; i++) {
        casillas[i].checked = gustos.generos.includes(casillas[i].value);
    }

    document.getElementById("notaEditar").value = gustos.nota;
    document.getElementById("epocaEditar").value = gustos.epoca;
}


// Guardar los cambios de gustos
function editarGustos(evento) {
    evento.preventDefault();

    const generos = leerGeneros("generosEditar");
    const error = document.getElementById("errorEditar");

    if (generos.length == 0) {
        error.textContent = "Selecciona al menos un genero.";
        return;
    }

    gustos = {
        generos: generos,
        nota: Number(document.getElementById("notaEditar").value),
        epoca: document.getElementById("epocaEditar").value
    };

    localStorage.setItem("gustosCine", JSON.stringify(gustos));

    actualizarPerfil();
    mostrarRecomendaciones();
    cambiarVista("inicio");
}


// Responder hablando
function hablar(texto) {
    if (vozActivada && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();

        const respuesta = new SpeechSynthesisUtterance(texto);
        respuesta.lang = "es-ES";
        window.speechSynthesis.speak(respuesta);
    }
}


// Buscar por voz
function buscarPorVoz() {
    const Reconocimiento = window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!Reconocimiento) {
        document.getElementById("vozEstado").textContent =
            "Tu navegador no permite usar el microfono.";
        return;
    }

    const microfono = new Reconocimiento();
    microfono.lang = "es-ES";

    document.getElementById("vozTitulo").textContent = "Te estoy escuchando...";
    document.getElementById("vozEstado").textContent = "Habla ahora";
    document.getElementById("microBtn").classList.add("listening");

    microfono.start();

    microfono.onresult = function (evento) {
        const frase = evento.results[0][0].transcript;

        cambiarVista("catalogo");
        document.getElementById("buscarTexto").value = frase;
        buscarPeliculas();

        document.getElementById("vozTitulo").textContent = "He entendido esto";
        document.getElementById("vozEstado").textContent = frase;
        hablar("He buscado " + frase);
    };

    microfono.onerror = function () {
        document.getElementById("vozEstado").textContent =
            "No he podido reconocer la voz. Intentalo otra vez.";
    };

    microfono.onend = function () {
        document.getElementById("microBtn").classList.remove("listening");
    };
}


// Asistente conversacional sencillo (sin conectar una IA)
function anadirMensaje(texto, tipo) {
    const chat = document.getElementById("chatMensajes");
    const mensaje = document.createElement("div");
    mensaje.className = "chat-message " + (tipo == "usuario" ? "user-message" : "assistant-message");
    mensaje.textContent = texto;
    chat.appendChild(mensaje);
    chat.scrollTop = chat.scrollHeight;
}

function normalizarTexto(texto) {
    return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function responderCineMatch(frase) {
    const texto = normalizarTexto(frase);
    let respuesta = "Puedo ayudarte con tus gustos y recomendarte películas. Prueba a decirme un género, una película que te guste o pide una recomendación.";

    // Detectar generos mencionados por el usuario
    const generos = [
        { palabras: ["accion", "peleas", "lucha", "combates"], genero: "Accion" },
        { palabras: ["ciencia ficcion", "espacio", "futuristas"], genero: "Ciencia ficcion" },
        { palabras: ["comedia", "graciosas", "humor"], genero: "Comedia" },
        { palabras: ["drama", "historias intensas"], genero: "Drama" },
        { palabras: ["animacion", "dibujos animados"], genero: "Animacion" },
        { palabras: ["terror", "miedo", "sustos"], genero: "Terror" },
        { palabras: ["aventura", "aventuras"], genero: "Aventura" },
        { palabras: ["suspense", "thriller", "intriga", "psicologicas"], genero: "Suspense" }
    ];

    let generosDetectados = [];
    for (let i = 0; i < generos.length; i++) {
        for (let j = 0; j < generos[i].palabras.length; j++) {
            if (texto.includes(generos[i].palabras[j])) {
                generosDetectados.push(generos[i].genero);
                break;
            }
        }
    }

    if ((texto.includes("de que trata") || texto.includes("argumento")) &&
        (texto.includes("club de la lucha") || texto.includes("fight club"))) {
        respuesta = "El club de la lucha trata sobre un hombre insatisfecho con su vida que conoce a Tyler Durden. Juntos crean un club clandestino de lucha que acaba convirtiéndose en algo mucho más grande.";
    } else if (texto.includes("club de la lucha") || texto.includes("fight club")) {
        // El ejemplo de la película añade gustos relacionados que hemos definido manualmente
        const relacionados = ["Drama", "Suspense"];
        if (gustos == null) {
            gustos = { generos: relacionados, nota: 0, epoca: "todas" };
        } else {
            for (let i = 0; i < relacionados.length; i++) {
                if (!gustos.generos.includes(relacionados[i])) gustos.generos.push(relacionados[i]);
            }
        }
        localStorage.setItem("gustosCine", JSON.stringify(gustos));
        respuesta = "¡Buena elección! El club de la lucha mezcla drama, tensión psicológica y una historia intensa. He añadido drama y suspense a tus gustos. Puedes probar con Joker y Shutter Island.";
    } else if (generosDetectados.length > 0) {
        if (gustos == null) gustos = { generos: [], nota: 0, epoca: "todas" };
        for (let i = 0; i < generosDetectados.length; i++) {
            if (!gustos.generos.includes(generosDetectados[i])) gustos.generos.push(generosDetectados[i]);
        }
        localStorage.setItem("gustosCine", JSON.stringify(gustos));
        respuesta = "¡Perfecto! He añadido " + generosDetectados.join(" y ") + " a tus géneros favoritos. Ya los tendré en cuenta para recomendarte películas.";
    } else if (texto.includes("otra") || texto.includes("recomiend") || texto.includes("pelicula")) {
        if (gustos == null || gustos.generos.length == 0) {
            respuesta = "Antes de recomendarte algo, cuéntame qué género o qué película te gusta. Por ejemplo, puedes decirme que te gusta El club de la lucha.";
        } else {
            let candidatas = [];
            for (let i = 0; i < peliculas.length; i++) {
                if (gustos.generos.includes(peliculas[i].genero)) candidatas.push(peliculas[i]);
            }
            if (candidatas.length > 0) {
                const elegida = candidatas[Math.floor(Math.random() * candidatas.length)];
                respuesta = "Te recomiendo " + elegida.titulo + ". " + elegida.descripcion;
            } else {
                respuesta = "Todavía no tengo suficientes películas de esos géneros en el catálogo. Puedes probar con otro género.";
            }
        }
    } else if (texto.includes("que sabes de mi") || texto.includes("mis gustos") || texto.includes("que me gusta")) {
        if (gustos != null && gustos.generos.length > 0) {
            respuesta = "Por ahora sé que te gustan estos géneros: " + gustos.generos.join(", ") + ". Puedes contarme más películas que te gusten.";
        } else {
            respuesta = "Todavía no conozco tus gustos. Cuéntame qué géneros o películas te gustan.";
        }
    }

    if (gustos != null) {
        localStorage.setItem("gustosCine", JSON.stringify(gustos));
        actualizarPerfil();
        mostrarRecomendaciones();
    }

    anadirMensaje(respuesta, "asistente");
    hablar(respuesta);
}

function enviarMensajeChat(texto) {
    const entrada = document.getElementById("chatTexto");
    const frase = (texto || entrada.value).trim();
    if (frase == "") return;

    anadirMensaje(frase, "usuario");
    entrada.value = "";
    responderCineMatch(frase);
}

function escucharChat() {
    const Reconocimiento = window.SpeechRecognition || window.webkitSpeechRecognition;
    const estado = document.getElementById("chatEstado");

    if (!Reconocimiento) {
        estado.textContent = "Tu navegador no admite reconocimiento de voz. Prueba con Chrome o Edge.";
        return;
    }

    const microfono = new Reconocimiento();
    microfono.lang = "es-ES";
    microfono.interimResults = false;
    estado.textContent = "Te estoy escuchando...";

    microfono.onresult = function (evento) {
        const frase = evento.results[0][0].transcript;
        document.getElementById("chatTexto").value = frase;
        estado.textContent = "He reconocido tu mensaje.";
        enviarMensajeChat(frase);
    };
    microfono.onerror = function () {
        estado.textContent = "No he podido escucharte. Comprueba el permiso del micrófono.";
    };
    microfono.onend = function () {
        if (estado.textContent == "Te estoy escuchando...") estado.textContent = "Puedes volver a intentarlo.";
    };
    microfono.start();
}


// Entrar directamente al asistente sin completar antes el cuestionario
document.getElementById("entrarAsistenteBtn").addEventListener("click", function () {
    cuestionario.classList.add("hidden");
    aplicacion.classList.remove("hidden");
    document.body.classList.remove("setup-mode");
    cambiarVista("asistente");
});

// Eventos de los formularios
document.getElementById("gustosForm").addEventListener("submit", guardarGustos);
document.getElementById("editarGustosForm").addEventListener("submit", editarGustos);


// Eventos del menu
const botonesMenu = document.querySelectorAll(".nav-item");

for (let i = 0; i < botonesMenu.length; i++) {
    botonesMenu[i].addEventListener("click", function () {
        cambiarVista(this.dataset.view);
    });
}

document.querySelectorAll("[data-view]").forEach(function (boton) {
    boton.addEventListener("click", function () {
        if (boton.classList.contains("soft-button")) {
            cambiarVista(boton.dataset.view);
        }
    });
});

document.getElementById("logoInicio").addEventListener("click", function (evento) {
    evento.preventDefault();
    cambiarVista("inicio");
});

document.getElementById("buscarBtn").addEventListener("click", buscarPeliculas);

document.getElementById("buscarTexto").addEventListener("input", buscarPeliculas);
document.getElementById("filtroGenero").addEventListener("change", buscarPeliculas);

document.getElementById("microBtn").addEventListener("click", buscarPorVoz);
document.getElementById("microCatalogoBtn").addEventListener("click", buscarPorVoz);

document.getElementById("chatEnviar").addEventListener("click", function () {
    enviarMensajeChat();
});
document.getElementById("chatTexto").addEventListener("keydown", function (evento) {
    if (evento.key == "Enter") enviarMensajeChat();
});
document.getElementById("chatMicrofono").addEventListener("click", escucharChat);
document.getElementById("abrirAsistenteBtn").addEventListener("click", function () {
    cambiarVista("asistente");
});
document.querySelectorAll(".example-question").forEach(function (boton) {
    boton.addEventListener("click", function () {
        enviarMensajeChat(boton.dataset.message);
    });
});


// Activar o silenciar respuestas de voz
document.getElementById("vozRespuestaBtn").addEventListener("click", function () {
    vozActivada = !vozActivada;

    if (vozActivada) {
        this.textContent = "🔊 Respuestas habladas activadas";
    } else {
        this.textContent = "🔇 Respuestas habladas desactivadas";
        window.speechSynthesis.cancel();
    }
});


// Cambiar entre tema claro y oscuro
document.getElementById("temaBtn").addEventListener("click", function () {
    document.body.classList.toggle("dark");
});


// Al abrir la pagina, miramos si ya contesto el cuestionario
if (gustos == null) {
    document.body.classList.add("setup-mode");
    cuestionario.classList.remove("hidden");
    aplicacion.classList.add("hidden");
} else {
    document.body.classList.remove("setup-mode");
    cuestionario.classList.add("hidden");
    aplicacion.classList.remove("hidden");

    actualizarPerfil();
    mostrarRecomendaciones();
}
