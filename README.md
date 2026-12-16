# Asteroids

Clon del clásico arcade **Asteroids** implementado en canvas HTML5 puro, sin dependencias ni bundler.

## Descripción

Nave espacial en un campo de asteroides con envolvimiento de bordes (el espacio es toroidal). Destruye asteroides para sumar puntos: los grandes se parten en medianos, los medianos en pequeños. Incluye tres power-ups: "Velocidad" (aumenta el empuje de la nave), "Ráfaga Triple" (dispara 3 balas en abanico) y "Escudo" (burbuja que neutraliza asteroides al contacto), cada uno con una duración de 5 segundos.

## Tecnologías

- **HTML5 Canvas** — renderizado 2D
- **JavaScript (ES6+)** — lógica del juego en un solo archivo `game.js`
- Sin frameworks, sin bundler, sin dependencias

## Cómo correr

Abre `index.html` directamente en el navegador (doble clic), o usa un servidor local:

```bash
npx serve .
```

Luego visita `http://localhost:3000`.

## Controles

| Tecla     | Acción     |
| --------- | ---------- |
| `←` `→`   | Rotar nave |
| `↑`       | Propulsar  |
| `Espacio` | Disparar   |
| `S`       | Cambiar skin |

## Puntuación

| Asteroide | Puntos |
| --------- | ------ |
| Grande    | 20     |
| Mediano   | 50     |
| Pequeño   | 100    |

## Características

- 3 vidas con invencibilidad temporal al reaparecer (parpadeo)
- Asteroides se parten en fragmentos más pequeños al ser destruidos
- Partículas de explosión al destruir asteroides
- Power-up "Velocidad" (»», amarillo): al destruir un asteroide aparece en su posición (máx. 1 activo), multiplica el empuje ×1.8 durante 5 s; la rotación y demás atributos no cambian
- Power-up "Ráfaga Triple" (|||, cian): también aparece al destruir un asteroide (máx. 1 activo, el tipo se elige al azar); durante 5 s cada disparo emite 3 balas en abanico (una central y dos desviadas ±12°)
- Power-up "Escudo" (burbuja, cian): tercer tipo que puede aparecer al destruir un asteroide (máx. 1 activo, el tipo se elige al azar); al recogerlo rodea la nave con una burbuja cian de 3 s que neutraliza asteroides y Estrella Fugaz al contacto (explotan sin repartir fragmentos y sin dar puntos)
- 4 skins de nave (Clásica, Cometa, Murciélago, Carguero): se ciclan con `S` y la elección se guarda en `localStorage`
