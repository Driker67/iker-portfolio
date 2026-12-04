# Publicar el portfolio en Vercel

## Estructura correcta
Este paquete está preparado para que `index.html` esté directamente en la raíz.
No abras ni publiques únicamente la carpeta `proyectos`.

```text
iker-portfolio/
├── index.html
├── ENLACES_PROYECTOS.md
├── evidencias/
├── descargas/
└── proyectos/
    ├── CineMatch/
    │   └── index.html
    ├── MaquiPro/
    │   └── index.html
    ├── OrbitAsistente/
    │   └── index.html
    ├── HotelApp/
    └── RestauranteJavaFX/
```

## Publicar mediante Drop to Deploy
1. Descomprime este ZIP.
2. En Vercel, crea un proyecto nuevo y selecciona la carpeta `iker-portfolio` descomprimida.
3. Comprueba que la carpeta seleccionada contiene directamente `index.html` y `proyectos/`.
4. No selecciones `proyectos`, `OrbitAsistente` ni ninguna subcarpeta.
5. No hace falta Build Command ni Output Directory para este sitio HTML estático.

## Publicar conectado a GitHub
1. Sube el contenido de esta carpeta al repositorio `Driker67/iker-portfolio`, manteniendo `index.html` en la raíz del repositorio.
2. En Vercel, importa ese repositorio.
3. En Project Settings, deja Root Directory en `./`.
4. Framework Preset: Other. Build Command vacío. Output Directory vacío o `.` si Vercel lo solicita.
5. Cada `git push` a la rama configurada generará un nuevo despliegue.

## Comprobación
- La dirección principal `/` debe mostrar el portfolio de Iker Trave Molina.
- `/proyectos/CineMatch/` debe mostrar CineMatch.
- `/proyectos/MaquiPro/` debe mostrar MaquiPro.
- `/proyectos/OrbitAsistente/` debe mostrar Orbit.
