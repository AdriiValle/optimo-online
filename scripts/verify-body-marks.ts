/**
 * Prueba de `lib/body-marks.ts` (texto de «Molestias» ↔ marcas del monigote).
 * Uso: npx tsx scripts/verify-body-marks.ts   → exit 0 si pasan todos los asserts.
 */
import { readMarks, setMark, ZONE_LABEL } from "../lib/body-marks";

let passed = 0;
let failed = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) passed++;
  else {
    failed++;
    console.error(`✘ ${name}\n    esperado: ${e}\n    obtenido: ${a}`);
  }
}
const marks = (t: string) => [...readMarks(t)];

// Nombres y lados
check("lado masculino", ZONE_LABEL["isquios-d"], "isquio derecho");
check("lado femenino", ZONE_LABEL["rodilla-i"], "rodilla izquierda");
check("sin lado", [ZONE_LABEL.abdomen, ZONE_LABEL.lumbar, ZONE_LABEL.cuello, ZONE_LABEL["cuello-d"]], ["abdomen", "lumbar", "cuello", undefined]);

// Marcar desde vacío y añadir
let t = setMark("", "isquios-d", "molestia");
check("marcar en vacío", t, "Molestia: isquio derecho");
t = setMark(t, "rodilla-i", "molestia");
check("añadir a la misma línea", t, "Molestia: isquio derecho, rodilla izquierda");
t = setMark(t, "gemelo-i", "cargado");
check("otra línea para cargado", t, "Molestia: isquio derecho, rodilla izquierda\nCargado: gemelo izquierdo");
check("lectura", marks(t), [["isquios-d", "molestia"], ["rodilla-i", "molestia"], ["gemelo-i", "cargado"]]);

// Cambiar de tipo
t = setMark(t, "isquios-d", "cargado");
check("cambiar de tipo", t, "Molestia: rodilla izquierda\nCargado: gemelo izquierdo, isquio derecho");
check("marcar igual no duplica", setMark(t, "gemelo-i", "cargado"), "Molestia: rodilla izquierda\nCargado: gemelo izquierdo, isquio derecho");

// Quitar y dejar vacío
t = setMark(t, "rodilla-i", null);
check("quitar el último de una línea la borra", t, "Cargado: gemelo izquierdo, isquio derecho");
t = setMark(setMark(t, "gemelo-i", null), "isquios-d", null);
check("quitar todo deja vacío", t, "");
check("quitar algo no marcado no cambia nada", setMark("Me duele algo", "pie-d", null), "Me duele algo");

// Texto libre intacto
const free = "Noto la rodilla rara al bajar escaleras.\n\nDormí mal.";
t = setMark(free, "rodilla-i", "molestia");
check("texto libre: añade al final", t, `${free}\nMolestia: rodilla izquierda`);
check("texto libre: quitar devuelve el original", setMark(t, "rodilla-i", null), free);
check("texto libre con salto final", setMark("Algo\n", "pie-d", "cargado"), "Algo\nCargado: pie derecho");
check("frase con «molestia» en medio no es línea de marcas", marks("Tengo molestia: rodilla izquierda"), []);
const mid = "Antes\nMolestia: pie derecho\nDespués";
check("línea en medio se actualiza en su sitio", setMark(mid, "pie-i", "molestia"), "Antes\nMolestia: pie derecho, pie izquierdo\nDespués");
check("línea en medio se borra sin tocar el resto", setMark(mid, "pie-d", null), "Antes\nDespués");

// Ida y vuelta
const all = Object.keys(ZONE_LABEL);
t = all.reduce((acc, k, i) => setMark(acc, k, i % 2 ? "cargado" : "molestia"), "Nota previa");
check("ida y vuelta: todas las zonas", marks(t).length, all.length);
check("ida y vuelta: tipos", marks(t).every(([k, m]) => m === (all.indexOf(k) % 2 ? "cargado" : "molestia")), true);
check("ida y vuelta: quitar todas", all.reduce((acc, k) => setMark(acc, k, null), t), "Nota previa");

// Línea editada a mano
const hand = "molestia:  Rodilla izq ,  ISQUIO derecho,biceps  izquierdo";
check("a mano: tildes, mayúsculas y espacios", marks(hand), [["isquios-d", "molestia"], ["biceps-i", "molestia"]]);
check("a mano: zona desconocida se conserva", setMark(hand, "isquios-d", null), "molestia: Rodilla izq, biceps  izquierdo");
check("a mano: solo desconocida no se borra", setMark("Molestia: rodilla izq, pie derecho", "pie-d", null), "Molestia: rodilla izq");
check("a mano: se añade tras lo desconocido", setMark("Cargado: espalda alta", "espalda-d", "cargado"), "Cargado: espalda alta, espalda derecha");
check("a mano: «Cargado:» vacío se rellena", setMark("Cargado:", "pie-i", "cargado"), "Cargado: pie izquierdo");

console.log(`${passed} asserts OK, ${failed} fallidos`);
if (failed > 0) process.exit(1);
