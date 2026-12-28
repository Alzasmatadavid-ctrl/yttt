# Valle Rex

Juego 3D para móvil en vertical (Three.js + Vite). Montas un T-Rex por un valle
prehistórico sin fin: recolectas, fabricas, domesticas y construyes tu base.
Puedes bajarte y montar cualquier animal, también volar en pterodáctilo, si antes
lo calmas con dardos de monta (ballesta) o lo rindes a balazos (rifle).

```
npm install
npm run dev     # probar en local
npm run build   # genera dist/index.html, un único archivo con todo dentro
```

En ordenador: WASD o flechas, espacio para atacar, mayúsculas para correr.

`src/util.js` define el relieve dos veces (JS y GLSL): si cambias una fórmula, cambia la otra.

## Modelos (todos CC0 1.0, dominio público)

Convertidos a GLB, con el color pasado a la malla. El juego los suaviza y les
añade la piel de escamas al cargar.

| Archivo | Original | Fuente |
| --- | --- | --- |
| `trex.glb` | Animated Dinosaur Pack, Quaternius | https://quaternius.com/packs/animateddinosaurs.html |
| `human.glb` | Animated Human, Quaternius | https://opengameart.org/content/animated-human-low-poly |
| `frill.glb` | Frilled Dino | https://opengameart.org/content/frilled-dino |
| `neck.glb` | Longneck Dino | https://opengameart.org/content/longneck-dino |
| `trike.glb` | Low Spec Triceratops (sin animar; el paso lo calcula el juego) | https://opengameart.org/content/low-spec-triceratops |
| `ptero.glb` | Low Spec Pterosaur | https://opengameart.org/content/low-spec-pterosaur |

## Texturas

De ambientCG, CC0 1.0 (https://docs.ambientcg.com/license/), reducidas y comprimidas a WebP:
`grass` = Ground037, `dirt` = Ground054, `rock` = Rock030, `bark` = Bark012, `wood` = Planks012.

Hechas para este juego: `skin`, `clouds`, `puff`, `pine`, `palm`, `fern`.
