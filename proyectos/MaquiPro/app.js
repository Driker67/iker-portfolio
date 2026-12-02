const $ = (id) => document.getElementById(id);

const ACCIONES = {
    "Abrir puerta": "Acceso de carga: apertura registrada",
    "Cerrar puerta": "Acceso de carga: cierre registrado",
    "Iniciar carga": "Operacion de carga iniciada",
    "Pausar operacion": "Operacion pausada",
    "Detener equipos": "Orden de parada registrada",
    "Confirmar tarea": "Tarea confirmada",
    "Cancelar accion": "Accion cancelada"
};

const COMANDOS_VOZ = [
    { frases: ["abrir puerta"], accion: "Abrir puerta" },
    { frases: ["cerrar puerta"], accion: "Cerrar puerta" },
    { frases: ["iniciar carga"], accion: "Iniciar carga" },
    { frases: ["pausar operacion"], accion: "Pausar operacion" },
    { frases: ["detener maquina", "detener equipos"], accion: "Detener equipos" },
    { frases: ["confirmar tarea"], accion: "Confirmar tarea" }
];

const state = {
    tareas: [],
    recognition: null,
    escuchando: false,
    handLandmarker: null,
    stream: null,
    camaraActiva: false,
    cargandoCamara: false,
    frameId: null,
    cameraGeneration: 0,
    ultimoFrame: -1,
    ultimoGestoTimestamp: 0,
    swipe: { xInicial: null, timestamp: 0 },
    gestoActual: { nombre: "", inicio: 0, ejecutado: false },
    visor3d: null
};

function limpiarTexto(texto) {
    return String(texto)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function resolverAccion(nombreAccion) {
    const texto = limpiarTexto(nombreAccion);
    if (texto.startsWith("pausar operaci")) return "Pausar operacion";
    // El atributo del botón de pausa ya contiene caracteres con codificación rota.
    const equivalencias = {
        "abrir puerta": "Abrir puerta",
        "cerrar puerta": "Cerrar puerta",
        "iniciar carga": "Iniciar carga",
        "pausar operacion": "Pausar operacion",
        "pausar operaci3n": "Pausar operacion",
        "detener equipos": "Detener equipos",
        "confirmar tarea": "Confirmar tarea",
        "cancelar accion": "Cancelar accion"
    };
    return equivalencias[texto] || null;
}

function mostrarToast(mensaje) {
    const toast = $("toast");
    if (!toast) return;
    toast.textContent = mensaje;
    toast.classList.add("show");
    clearTimeout(mostrarToast.temporizador);
    mostrarToast.temporizador = setTimeout(() => toast.classList.remove("show"), 2400);
}

function actualizarHistorial() {
    const contenedor = $("taskList");
    if (!contenedor || !$("taskCount")) return;

    const total = state.tareas.length;
    $("taskCount").textContent = `${total} ${total === 1 ? "tarea" : "tareas"}`;
    contenedor.replaceChildren();

    if (total === 0) {
        const vacio = document.createElement("p");
        vacio.className = "hint";
        vacio.textContent = "Todavia no hay tareas registradas. Utiliza la voz, los gestos o los botones de prueba.";
        contenedor.append(vacio);
        return;
    }

    state.tareas.slice().reverse().forEach((tarea) => {
        const fila = document.createElement("div");
        fila.className = "taskrow";
        fila.textContent = tarea.texto;
        if (tarea.confirmada) {
            const estado = document.createElement("small");
            estado.className = "tasktime";
            estado.textContent = "Confirmada";
            fila.append(estado);
        }
        contenedor.append(fila);
    });
}

function lanzarAccion(nombreAccion, origen = "Interfaz") {
    const accion = resolverAccion(nombreAccion);
    if (!accion) {
        mostrarToast("Accion no valida");
        return false;
    }

    const hora = new Date().toLocaleTimeString("es-ES");
    if (accion === "Confirmar tarea") {
        const pendiente = [...state.tareas].reverse().find((tarea) => !tarea.confirmada && !tarea.confirmacion);
        if (pendiente) {
            pendiente.confirmada = true;
            state.tareas.push({ texto: `Confirmacion de tarea: ${pendiente.accion} - ${origen} - ${hora}`, confirmacion: true });
            actualizarHistorial();
            mostrarToast(`Tarea confirmada: ${pendiente.accion}`);
            return true;
        }
        state.tareas.push({ texto: `Confirmar tarea - ${origen} - ${hora} (sin tareas pendientes)`, confirmacion: true });
        actualizarHistorial();
        mostrarToast("No hay tareas pendientes por confirmar");
        return true;
    }
    state.tareas.push({ texto: `${accion} - ${origen} - ${hora}`, accion, confirmada: false, confirmacion: false });
    actualizarHistorial();
    mostrarToast(ACCIONES[accion]);
    return true;
}

// Voz: el navegador solicita el permiso al activar el microfono.
function configurarVoz() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        $("voiceStatus").textContent = "El navegador no admite reconocimiento de voz. Usa los botones.";
        $("stateVoice").textContent = "Voz: no disponible";
        $("micBtn").disabled = true;
        return;
    }

    const reconocimiento = new SpeechRecognition();
    reconocimiento.lang = "es-ES";
    reconocimiento.continuous = true;
    reconocimiento.interimResults = true;

    reconocimiento.onstart = () => {
        state.escuchando = true;
        $("voiceStatus").textContent = "Escuchando...";
        $("stateVoice").textContent = "Voz: activa";
        $("micBtn").classList.add("listening");
        $("micBtn").setAttribute("aria-pressed", "true");
    };

    reconocimiento.onresult = (evento) => {
        for (let i = evento.resultIndex; i < evento.results.length; i++) {
            const resultado = evento.results[i];
            const transcripcion = resultado[0].transcript.trim();
            $("voiceTranscript").textContent = `Has dicho: ${transcripcion}`;
            if (!resultado.isFinal) continue;

            const frase = limpiarTexto(transcripcion);
            const comando = COMANDOS_VOZ.find((item) => item.frases.some((f) => frase === limpiarTexto(f)));
            if (comando) {
                lanzarAccion(comando.accion, "Voz");
                $("voiceStatus").textContent = "Escuchando...";
            } else {
                $("voiceStatus").textContent = "Comando no reconocido";
            }
        }
    };

    reconocimiento.onerror = (evento) => {
        const mensajes = {
            "not-allowed": "Permiso del microfono denegado. Usa los botones.",
            "service-not-allowed": "El navegador no permite el reconocimiento de voz. Usa los botones.",
            "no-speech": "No se detecto voz. Puedes volver a intentarlo.",
            "audio-capture": "No se encontro un microfono disponible. Usa los botones."
        };
        $("voiceStatus").textContent = mensajes[evento.error] || `Error de voz: ${evento.error}.`;
        if (evento.error === "not-allowed" || evento.error === "service-not-allowed") {
            $("stateVoice").textContent = "Voz: sin permiso";
        }
    };

    reconocimiento.onend = () => {
        state.escuchando = false;
        $("micBtn").classList.remove("listening");
        $("micBtn").setAttribute("aria-pressed", "false");
        if ($("stateVoice").textContent !== "Voz: sin permiso") {
            $("stateVoice").textContent = "Voz: apagada";
        }
        if (["Escuchando...", "Comando no reconocido"].includes($("voiceStatus").textContent)) {
            $("voiceStatus").textContent = "Reconocimiento detenido";
        }
    };

    state.recognition = reconocimiento;
}

// Camara y gestos con MediaPipe.
const MP_VERSION = "0.10.21";
const MP_BUNDLES = [
    `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`,
    `https://unpkg.com/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`,
    `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/+esm`
];
const MP_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MP_MODELO = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

async function importarMediaPipe() {
    let ultimoError = null;
    for (const url of MP_BUNDLES) {
        try {
            return await import(url);
        } catch (error) {
            console.warn("No se pudo importar", url, error);
            ultimoError = error;
        }
    }
    throw ultimoError;
}

async function inicializarMediaPipe() {
    try {
        $("handStatus").textContent = "Cargando detector de manos (puede tardar unos segundos)...";
        const vision = await importarMediaPipe();
        const archivos = await vision.FilesetResolver.forVisionTasks(MP_WASM);
        const opciones = (delegate) => ({
            baseOptions: { modelAssetPath: MP_MODELO, delegate },
            runningMode: "VIDEO",
            numHands: 2,
            minHandDetectionConfidence: 0.5,
            minHandPresenceConfidence: 0.5,
            minTrackingConfidence: 0.5
        });
        try {
            state.handLandmarker = await vision.HandLandmarker.createFromOptions(archivos, opciones("GPU"));
        } catch (errorGpu) {
            console.warn("GPU no disponible, usando CPU:", errorGpu);
            state.handLandmarker = await vision.HandLandmarker.createFromOptions(archivos, opciones("CPU"));
        }
        return true;
    } catch (error) {
        console.error("Fallo cargando MediaPipe:", error);
        $("handStatus").textContent = `No se pudo cargar el detector de manos (${error?.message || error}). Comprueba la conexion y usa los botones.`;
        return false;
    }
}

async function encenderCamara() {
    if (state.camaraActiva || state.cargandoCamara) return;
    if (!navigator.mediaDevices?.getUserMedia) {
        $("handStatus").textContent = `La camara no esta disponible aqui (${location.protocol}//${location.host || "archivo local"}). Abre la web desde http://localhost o HTTPS, no con una IP de red. Usa los botones.`;
        return;
    }

    state.cargandoCamara = true;
    const generacion = ++state.cameraGeneration;
    $("startCamera").disabled = true;
    $("handStatus").textContent = "Solicitando permiso de camara...";
    try {
        const flujo = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
            audio: false
        });
        if (generacion !== state.cameraGeneration) {
            flujo.getTracks().forEach((pista) => pista.stop());
            return;
        }
        state.stream = flujo;

        // 1) Primero se muestra la camara: asi se ve que el permiso funciona.
        const video = $("cameraVideo");
        video.srcObject = state.stream;
        video.hidden = false;
        $("cameraPlaceholder").hidden = true;
        await video.play();
        if (generacion !== state.cameraGeneration) return;

        // 2) Despues se carga el detector (descarga el modelo la primera vez).
        if (!state.handLandmarker && !(await inicializarMediaPipe())) {
            const mensaje = $("handStatus").textContent;
            apagarCamara();
            $("handStatus").textContent = mensaje;
            return;
        }
        if (generacion !== state.cameraGeneration) {
            flujo.getTracks().forEach((pista) => pista.stop());
            state.stream = null;
            return;
        }

        const canvas = $("handCanvas");
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        canvas.hidden = false;
        state.camaraActiva = true;
        state.ultimoFrame = -1;
        $("stopCamera").disabled = false;
        $("stateCamera").textContent = "Camara: activa";
        $("handStatus").textContent = "Camara activa. Muestra una mano abierta, un pulgar arriba o un puño.";
        procesarVideo();
    } catch (error) {
        console.error("No se pudo iniciar la camara:", error);
        if (generacion === state.cameraGeneration) apagarCamara();
        if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
            $("handStatus").textContent = "Permiso de camara denegado. Pulsa el icono del candado/camara junto a la barra de direcciones, permite la camara y recarga la pagina.";
        } else if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
            $("handStatus").textContent = "No se encontro una camara. Usa los botones.";
        } else {
            $("handStatus").textContent = `No se pudo activar la camara (${error.name}: ${error.message}). Usa los botones.`;
        }
    } finally {
        if (generacion === state.cameraGeneration) {
            state.cargandoCamara = false;
            if (!state.camaraActiva) $("startCamera").disabled = false;
        }
    }
}

function apagarCamara() {
    state.cameraGeneration++;
    state.cargandoCamara = false;
    state.camaraActiva = false;
    if (state.frameId !== null) cancelAnimationFrame(state.frameId);
    state.frameId = null;
    if (state.stream) {
        state.stream.getTracks().forEach((pista) => pista.stop());
        state.stream = null;
    }
    const video = $("cameraVideo");
    if (video) {
        video.pause();
        video.srcObject = null;
        video.hidden = true;
    }
    if ($("handCanvas")) $("handCanvas").hidden = true;
    if ($("cameraPlaceholder")) $("cameraPlaceholder").hidden = false;
    if ($("startCamera")) $("startCamera").disabled = false;
    if ($("stopCamera")) $("stopCamera").disabled = true;
    if ($("stateCamera")) $("stateCamera").textContent = "Camara: apagada";
    if ($("handStatus")) $("handStatus").textContent = "Camara apagada.";
    state.swipe = { xInicial: null, timestamp: 0 };
    state.gestoActual = { nombre: "", inicio: 0, ejecutado: false };
}

function pintarEsqueleto(puntos, contexto, canvas) {
    const conexiones = [
        [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8],
        [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15],
        [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]
    ];
    contexto.strokeStyle = "#00ff88";
    contexto.fillStyle = "#00ff88";
    contexto.lineWidth = 3;
    conexiones.forEach(([a, b]) => {
        contexto.beginPath();
        contexto.moveTo(puntos[a].x * canvas.width, puntos[a].y * canvas.height);
        contexto.lineTo(puntos[b].x * canvas.width, puntos[b].y * canvas.height);
        contexto.stroke();
    });
    puntos.forEach((punto) => {
        contexto.beginPath();
        contexto.arc(punto.x * canvas.width, punto.y * canvas.height, 4, 0, Math.PI * 2);
        contexto.fill();
    });
}

function procesarVideo() {
    if (!state.camaraActiva) return;
    const video = $("cameraVideo");
    const canvas = $("handCanvas");
    const contexto = canvas.getContext("2d");
    if (video.readyState >= 2 && video.currentTime !== state.ultimoFrame) {
        state.ultimoFrame = video.currentTime;
        try {
            const resultado = state.handLandmarker.detectForVideo(video, performance.now());
            contexto.clearRect(0, 0, canvas.width, canvas.height);
            if (resultado.landmarks.length > 0) {
                resultado.landmarks.forEach((mano) => pintarEsqueleto(mano, contexto, canvas));
                if (!detectarSwipe(resultado.landmarks)) evaluarGestos(resultado.landmarks);
            } else {
                $("handStatus").textContent = "No se detectan manos";
                state.swipe.xInicial = null;
                state.gestoActual.nombre = "";
            }
        } catch (error) {
            console.error("Fallo analizando el fotograma:", error);
            $("handStatus").textContent = "Fallo al analizar la camara. Reinicia el control gestual.";
            apagarCamara();
            return;
        }
    }
    state.frameId = requestAnimationFrame(procesarVideo);
}

function dispararGesto(accion, etiqueta) {
    const ahora = Date.now();
    if (ahora - state.ultimoGestoTimestamp < 1800) return;
    state.ultimoGestoTimestamp = ahora;
    $("handStatus").textContent = `Gesto detectado: ${etiqueta}`;
    lanzarAccion(accion, "Gesto");
}

function evaluarGestos(manos) {
    let nombreGesto = "";
    let accion = "";
    if (manos.length === 1) {
        const mano = manos[0];
        const dedoArriba = (punta, nudillo) => mano[punta].y < mano[nudillo].y;
        const manoAbierta = [8, 12, 16, 20].every((punta, i) => dedoArriba(punta, [6, 10, 14, 18][i]));
        const dedosPlegados = [8, 12, 16, 20].every((punta, i) => !dedoArriba(punta, [6, 10, 14, 18][i]));
        const pulgarArriba = mano[4].y < mano[3].y && mano[4].y < mano[2].y && dedosPlegados;
        if (pulgarArriba) {
            nombreGesto = "Pulgar arriba";
            accion = "Confirmar tarea";
        } else if (manoAbierta) {
            nombreGesto = "Mano abierta";
            accion = "Iniciar carga";
        } else if (dedosPlegados) {
            nombreGesto = "Puño cerrado";
            accion = "Pausar operacion";
        }
    } else if (manos.length === 2) {
        const a = manos[0][0];
        const b = manos[1][0];
        const distancia = Math.hypot(a.x - b.x, a.y - b.y);
        const centroX = (a.x + b.x) / 2;
        // Criterio: las muñecas se aproximan (distancia < 25 % del encuadre)
        // y ambas quedan alrededor de la zona central de la imagen.
        if (distancia < 0.25 && centroX > 0.3 && centroX < 0.7) {
            nombreGesto = "Dos manos juntas";
            accion = "Detener equipos";
        }
    }

    if (!nombreGesto) {
        state.gestoActual = { nombre: "", inicio: 0, ejecutado: false };
        $("handStatus").textContent = manos.length ? "Mano detectada" : "No se detectan manos";
        return;
    }
    const ahora = Date.now();
    if (nombreGesto !== state.gestoActual.nombre) {
        state.gestoActual = { nombre: nombreGesto, inicio: ahora, ejecutado: false };
        $("handStatus").textContent = `Mantén el gesto: ${nombreGesto}`;
        return;
    }
    if (!state.gestoActual.ejecutado && ahora - state.gestoActual.inicio >= 700) {
        state.gestoActual.ejecutado = true;
        dispararGesto(accion, nombreGesto);
    }
}

function detectarSwipe(manos) {
    if (manos.length !== 1) {
        state.swipe.xInicial = null;
        return false;
    }
    const ahora = Date.now();
    const x = manos[0][0].x;
    if (state.swipe.xInicial === null || ahora - state.swipe.timestamp > 600) {
        state.swipe = { xInicial: x, timestamp: ahora };
        return false;
    }
    const dx = x - state.swipe.xInicial;
    if (Math.abs(dx) <= 0.18) return false;
    // La imagen está reflejada en pantalla: x creciente equivale a deslizar a la izquierda.
    if (dx > 0) dispararGesto("Abrir puerta", "Deslizar derecha a izquierda");
    else dispararGesto("Cerrar puerta", "Deslizar izquierda a derecha");
    state.swipe = { xInicial: null, timestamp: 0 };
    return true;
}

// Visor opcional de excavadora, construido con geometria basica de Three.js.
async function inicializarVisor3D() {
    const canvas = $("threeCanvas");
    if (!canvas || state.visor3d) return;
    try {
        const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js");
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(canvas.clientWidth || 800, canvas.clientHeight || 340, false);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x172b3b);
        scene.fog = new THREE.Fog(0x172b3b, 16, 34);
        const camera = new THREE.PerspectiveCamera(38, (canvas.clientWidth || 800) / (canvas.clientHeight || 340), 0.1, 100);
        camera.position.set(7.5, 5.2, 9);
        camera.lookAt(0, 1.3, 0);
        scene.add(new THREE.HemisphereLight(0xdcecff, 0x4c3b25, 2.2));
        const sol = new THREE.DirectionalLight(0xffffff, 3.2);
        sol.position.set(5, 9, 6);
        sol.castShadow = true;
        scene.add(sol);

        const maquinaria = new THREE.Group();
        scene.add(maquinaria);
        const amarillo = new THREE.MeshStandardMaterial({ color: 0xf2b51d, roughness: 0.68, metalness: 0.12 });
        const amarilloOscuro = new THREE.MeshStandardMaterial({ color: 0xc98b09, roughness: 0.75 });
        const oscuro = new THREE.MeshStandardMaterial({ color: 0x263542, roughness: 0.88 });
        const cristal = new THREE.MeshStandardMaterial({ color: 0x75b9cf, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.78 });
        const sueloMat = new THREE.MeshStandardMaterial({ color: 0x354450, roughness: 1 });
        const caja = (parent, material, size, pos, rot = [0, 0, 0]) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
            mesh.position.set(...pos);
            mesh.rotation.set(...rot);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            parent.add(mesh);
            return mesh;
        };

        // Tren de rodaje y orugas.
        caja(maquinaria, oscuro, [3.15, 0.36, 0.72], [0, 0.48, 0]);
        [-0.56, 0.56].forEach((z) => {
            caja(maquinaria, oscuro, [3.55, 0.42, 0.17], [0, 0.43, z]);
            [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25].forEach((x) => {
                const rodillo = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.2, 18), amarilloOscuro);
                rodillo.rotation.x = Math.PI / 2;
                rodillo.position.set(x, 0.43, z * 1.17);
                rodillo.castShadow = true;
                maquinaria.add(rodillo);
            });
        });
        // Chasis, contrapeso y cabina.
        caja(maquinaria, amarilloOscuro, [1.65, 0.48, 1.28], [-0.04, 0.94, 0]);
        caja(maquinaria, amarillo, [1.05, 0.62, 1.18], [-0.48, 1.43, 0]);
        caja(maquinaria, amarillo, [0.83, 1.2, 0.88], [0.48, 1.66, -0.02]);
        caja(maquinaria, cristal, [0.59, 0.73, 0.91], [0.52, 1.82, -0.02], [0, 0, -0.08]);
        caja(maquinaria, oscuro, [0.14, 0.82, 0.98], [0.06, 1.79, -0.02]);
        caja(maquinaria, amarilloOscuro, [0.45, 0.1, 0.92], [0.54, 2.29, -0.02]);
        // Brazo articulado; los pivotes permiten una animacion breve de demostracion.
        const brazoBase = new THREE.Group();
        brazoBase.position.set(0.78, 1.88, 0.02);
        maquinaria.add(brazoBase);
        caja(brazoBase, amarillo, [0.32, 1.38, 0.34], [0.24, 0.61, 0], [0, 0, -0.63]);
        caja(brazoBase, amarilloOscuro, [0.13, 0.98, 0.18], [0.39, 0.75, 0.2], [0, 0, -0.63]);
        const antebrazo = new THREE.Group();
        antebrazo.position.set(0.66, 1.05, 0);
        brazoBase.add(antebrazo);
        caja(antebrazo, amarillo, [0.25, 1.32, 0.28], [0.12, -0.55, 0], [0, 0, 0.36]);
        caja(antebrazo, amarilloOscuro, [0.11, 0.9, 0.13], [0.29, -0.54, 0.19], [0, 0, 0.35]);
        const pala = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 0.48, 5, 1, false), oscuro);
        pala.rotation.z = Math.PI / 2;
        pala.rotation.x = Math.PI / 2;
        pala.position.set(0.25, -1.35, 0);
        pala.castShadow = true;
        antebrazo.add(pala);
        caja(scene, sueloMat, [200, 0.1, 200], [0, 0.04, 0]);
        const rejilla = new THREE.GridHelper(30, 30, 0xa0adad, 0x65727a);
        rejilla.position.y = 0.095;
        scene.add(rejilla);

        const ajustar = () => {
            const ancho = canvas.clientWidth || 800;
            const alto = canvas.clientHeight || 340;
            renderer.setSize(ancho, alto, false);
            camera.aspect = ancho / alto;
            camera.updateProjectionMatrix();
        };
        const observer = new ResizeObserver(ajustar);
        observer.observe(canvas);
        state.visor3d = { THREE, renderer, scene, camera, maquinaria, brazoBase, antebrazo, observer, rotando: false, zoom: 1, frame: null };
        const animar = () => {
            const visor = state.visor3d;
            if (!visor) return;
            if (visor.rotando) visor.maquinaria.rotation.y += 0.008;
            visor.renderer.render(visor.scene, visor.camera);
            visor.frame = requestAnimationFrame(animar);
        };
        animar();
        conectarControles3D();
    } catch (error) {
        console.error("No se pudo cargar el visor 3D:", error);
        const mensaje = document.createElement("p");
        mensaje.className = "hint";
        mensaje.textContent = "No se pudo cargar el visor 3D. Comprueba tu conexion a internet.";
        canvas.replaceWith(mensaje);
        ["rotate3d", "zoomIn3d", "zoomOut3d", "reset3d"].forEach((id) => {
            if ($(id)) $(id).disabled = true;
        });
    }
}

function conectarControles3D() {
    const rotar = $("rotate3d");
    const acercar = $("zoomIn3d");
    const alejar = $("zoomOut3d");
    const restablecer = $("reset3d");
    if (!rotar || rotar.dataset.conectado) return;
    rotar.dataset.conectado = "true";
    rotar.addEventListener("click", () => {
        const visor = state.visor3d;
        visor.rotando = !visor.rotando;
        rotar.setAttribute("aria-pressed", String(visor.rotando));
        rotar.textContent = visor.rotando ? "Detener rotacion" : "Rotar";
    });
    acercar.addEventListener("click", () => {
        const v = state.visor3d;
        v.zoom = Math.max(0.65, v.zoom - 0.15);
        v.camera.position.multiplyScalar(0.85);
    });
    alejar.addEventListener("click", () => {
        const v = state.visor3d;
        v.zoom = Math.min(1.8, v.zoom + 0.15);
        v.camera.position.multiplyScalar(1.15);
    });
    restablecer.addEventListener("click", () => {
        const v = state.visor3d;
        v.rotando = false;
        v.zoom = 1;
        v.maquinaria.rotation.set(0, 0, 0);
        v.camera.position.set(7.5, 5.2, 9);
        v.camera.lookAt(0, 1.3, 0);
        rotar.textContent = "Rotar";
        rotar.setAttribute("aria-pressed", "false");
    });
}

// Eventos de los controles existentes.
document.querySelectorAll("[data-action]").forEach((boton) => {
    boton.addEventListener("click", () => lanzarAccion(boton.dataset.action, "Boton"));
});

document.querySelectorAll(".tab").forEach((pestana) => {
    pestana.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach((otra) => otra.classList.toggle("active", otra === pestana));
        document.querySelectorAll(".modepanel").forEach((panel) => panel.classList.remove("active"));
        const mostrarVoz = pestana.dataset.tab === "voice";
        $(mostrarVoz ? "voicePanel" : "handsPanel").classList.add("active");
        if (mostrarVoz && (state.camaraActiva || state.cargandoCamara)) apagarCamara();
        if (!mostrarVoz && state.escuchando) state.recognition?.stop();
    });
});

$("micBtn").addEventListener("click", () => {
    if (!state.recognition) configurarVoz();
    if (!state.recognition) return;
    try {
        if (state.escuchando) state.recognition.stop();
        else state.recognition.start();
    } catch (error) {
        console.error("No se pudo iniciar el reconocimiento:", error);
        $("voiceStatus").textContent = "No se pudo iniciar el reconocimiento. Espera un momento y vuelve a intentarlo.";
    }
});

$("startCamera").addEventListener("click", encenderCamara);
$("stopCamera").addEventListener("click", apagarCamara);
window.addEventListener("pagehide", apagarCamara);

actualizarHistorial();
inicializarVisor3D();
